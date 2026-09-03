import Appointment from "../user/AppointmentModel.js";
import Payment from "../user/PaymentModel.js";
import {
  initiateCamPayPayment,
  checkCamPayPaymentStatus,
} from "../services/campayService.js";

export const initiatePayment = async (req, res) => {
  try {
    const patientId = req.user.id;

    const {
      appointmentId,
      paymentMethod,
      phoneNumber,
    } = req.body;

    if (!appointmentId || !paymentMethod || !phoneNumber) {
      return res.status(400).json({
        success: false,
        message:
          "Appointment, payment method and phone number are required.",
      });
    }

    if (!["MTN_MOMO", "ORANGE_MONEY"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
    }

    const appointment = await Appointment.findOne({
      where: {
        id: appointmentId,
        patientId,
      },
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.paymentStatus === "PAID") {
      return res.status(400).json({
        success: false,
        message: "This appointment has already been paid.",
      });
    }

    if (!appointment.consultationFee) {
      return res.status(400).json({
        success: false,
        message: "Consultation fee has not been configured.",
      });
    }

    const reference = `SIMULATED-${appointment.id}-${Date.now()}`;

    if (process.env.PAYMENT_SIMULATION === "true") {
      appointment.paymentReference = reference;
      appointment.paymentStatus = "PAID";
      await appointment.save();

      await Payment.create({
        patientId,
        appointmentId: appointment.id,
        amount: Math.round(Number(appointment.consultationFee)),
        paymentMethod,
        transactionReference: reference,
        providerReference: reference,
        status: "SUCCESS",
        paidAt: new Date(),
      });

      return res.status(200).json({
        success: true,
        message: "Payment simulated successfully.",
        payment: {
          appointmentId: appointment.id,
          reference,
          amount: appointment.consultationFee,
          paymentMethod,
          status: "PAID",
          simulated: true,
        },
      });
    }

    const payment = await initiateCamPayPayment({
      amount: appointment.consultationFee,
      phoneNumber,
      description: `Healthcare consultation appointment #${appointment.id}`,
    });

    const providerReference =
      payment.reference ||
      payment.external_reference ||
      payment.transaction_id;

    if (!providerReference) {
      console.error("CamPay response:", payment);

      return res.status(502).json({
        success: false,
        message: "CamPay did not return a payment reference.",
      });
    }

    appointment.paymentReference = providerReference;
    appointment.paymentStatus = "PENDING";

    await appointment.save();

    await Payment.create({
      patientId,
      appointmentId: appointment.id,
      amount: Math.round(Number(appointment.consultationFee)),
      paymentMethod,
      transactionReference: providerReference,
      providerReference,
      status: "PENDING",
    });

    return res.status(200).json({
      success: true,
      message:
        "Payment initiated. Please confirm the payment on your phone.",
      payment: {
        appointmentId: appointment.id,
        reference: providerReference,
        amount: appointment.consultationFee,
        paymentMethod,
        status: appointment.paymentStatus,
      },
    });
  } catch (error) {
    console.error("Initiate payment error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to initiate payment.",
    });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { appointmentId } = req.params;

    const appointment = await Appointment.findOne({
      where: {
        id: appointmentId,
        patientId,
      },
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (!appointment.paymentReference) {
      return res.status(400).json({
        success: false,
        message: "No payment has been initiated for this appointment.",
      });
    }

    const payment = await checkCamPayPaymentStatus(
      appointment.paymentReference
    );

    console.log("CamPay status:", payment);

    const status = String(
      payment.status || payment.transaction_status || ""
    ).toUpperCase();

    if (
      status === "SUCCESSFUL" ||
      status === "SUCCESS" ||
      status === "COMPLETED"
    ) {
      appointment.paymentStatus = "PAID";

      await appointment.save();
      await Payment.update(
        { status: "SUCCESS", paidAt: new Date() },
        { where: { appointmentId: appointment.id, transactionReference: appointment.paymentReference } }
      );

      return res.status(200).json({
        success: true,
        message: "Payment successful.",
        payment: {
          appointmentId: appointment.id,
          reference: appointment.paymentReference,
          status: "PAID",
        },
      });
    }

    if (
      status === "FAILED" ||
      status === "CANCELLED" ||
      status === "CANCELED"
    ) {
      appointment.paymentStatus = "FAILED";

      await appointment.save();
      await Payment.update(
        { status: "FAILED", failureReason: "Provider reported a failed payment." },
        { where: { appointmentId: appointment.id, transactionReference: appointment.paymentReference } }
      );

      return res.status(200).json({
        success: false,
        message: "Payment failed.",
        payment: {
          appointmentId: appointment.id,
          reference: appointment.paymentReference,
          status: "FAILED",
        },
      });
    }

    return res.status(200).json({
      success: false,
      pending: true,
      message: "Payment is still pending.",
      payment: {
        appointmentId: appointment.id,
        reference: appointment.paymentReference,
        status: "PENDING",
      },
    });
  } catch (error) {
    console.error("Verify payment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment.",
    });
  }
};