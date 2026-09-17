import { sequelize } from "../config/db.js";
import Appointment from "../user/AppointmentModel.js";
import Payment from "../user/PaymentModel.js";
import User from "../user/user.model.js";
import {
  initiateCamPayPayment,
  checkCamPayPaymentStatus,
} from "../services/campayService.js";
import { notifyAppointmentConfirmed } from "../services/notificationService.js";

const PAYMENT_METHODS = ["MTN_MOMO", "ORANGE_MONEY"];

function validPhoneNumber(phoneNumber) {
  return /^(?:\+237)?6\d{8}$/.test(String(phoneNumber || "").replace(/\s/g, ""));
}

function isSuccessStatus(status) {
  return ["SUCCESSFUL", "SUCCESS", "COMPLETED"].includes(String(status || "").toUpperCase());
}

async function completePayment(appointment, payment, transaction) {
  appointment.paymentStatus = "PAID";
  appointment.status = "CONFIRMED";
  await appointment.save({ transaction });
  await payment.update({ status: "COMPLETED", paidAt: new Date() }, { transaction });
}

export const initiatePayment = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const patientId = req.user.id;

    const {
      appointmentId,
      paymentMethod,
      phoneNumber,
    } = req.body;

    if (!appointmentId || !paymentMethod || !phoneNumber) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message:
          "Appointment, payment method and phone number are required.",
      });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
    }

    if (!validPhoneNumber(phoneNumber)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: "Please enter a valid Cameroonian phone number." });
    }

    const appointment = await Appointment.findOne({
      where: {
        id: appointmentId,
        patientId,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!appointment) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const completedPayment = await Payment.findOne({
      where: { appointmentId: appointment.id, status: ["SUCCESS", "COMPLETED"] },
      transaction,
    });
    if (appointment.paymentStatus === "PAID" || completedPayment) {
      await transaction.rollback();
      return res.status(200).json({ success: true, message: "This appointment has already been paid.", payment: { appointmentId: appointment.id, reference: completedPayment?.transactionReference || appointment.paymentReference, status: "COMPLETED" } });
    }

    if (appointment.consultationType !== "ONLINE") {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Payment is only required for online consultations.",
      });
    }

    if (!appointment.consultationFee) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Consultation fee has not been configured.",
      });
    }

    const reference = `CAMPAY-${appointment.id}-${Date.now()}`;
    const paymentRecord = await Payment.create({
      patientId,
      appointmentId: appointment.id,
      amount: Math.round(Number(appointment.consultationFee)),
      paymentMethod,
      transactionReference: reference,
      providerReference: reference,
      status: "PENDING",
    }, { transaction });

    if (process.env.PAYMENT_SIMULATION === "true") {
      const failed = String(process.env.PAYMENT_SIMULATION_RESULT || "SUCCESS").toUpperCase() === "FAILED";
      appointment.paymentReference = reference;
      if (failed) {
        appointment.paymentStatus = "FAILED";
        await appointment.save({ transaction });
        await paymentRecord.update({ status: "FAILED", failureReason: "Simulated payment failure." }, { transaction });
        await transaction.commit();
        return res.status(200).json({ success: false, message: "Payment failed.", payment: { appointmentId: appointment.id, reference, status: "FAILED" } });
      }
      await completePayment(appointment, paymentRecord, transaction);
      await transaction.commit();
      try { await notifyAppointmentConfirmed(appointment, null); } catch (notificationError) { console.error("Payment notification error:", notificationError.message); }

      return res.status(200).json({
        success: true,
        message: "Payment successful.",
        payment: {
          appointmentId: appointment.id,
          reference,
          amount: appointment.consultationFee,
          paymentMethod,
          status: "COMPLETED",
          appointmentStatus: "CONFIRMED",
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
      await transaction.rollback();

      return res.status(502).json({
        success: false,
        message: "CamPay did not return a payment reference.",
      });
    }

    appointment.paymentReference = providerReference;
    appointment.paymentStatus = "PENDING";

    await appointment.save({ transaction });
    await paymentRecord.update({ transactionReference: providerReference, providerReference }, { transaction });
    await transaction.commit();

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
    if (!transaction.finished) await transaction.rollback();
    console.error("Initiate payment error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to initiate payment.",
    });
  }
};

export const verifyPayment = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const patientId = req.user.id;
    const { appointmentId } = req.params;

    const appointment = await Appointment.findOne({
      where: {
        id: appointmentId,
        patientId,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!appointment) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (!appointment.paymentReference) {
      await transaction.rollback();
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

    if (isSuccessStatus(status)) {
      const paymentRecord = await Payment.findOne({ where: { appointmentId: appointment.id, transactionReference: appointment.paymentReference }, transaction, lock: transaction.LOCK.UPDATE });
      if (!paymentRecord) {
        await transaction.rollback();
        return res.status(404).json({ success: false, message: "Payment record not found." });
      }
      await completePayment(appointment, paymentRecord, transaction);
      await transaction.commit();
      try { await notifyAppointmentConfirmed(appointment, null); } catch (notificationError) { console.error("Payment notification error:", notificationError.message); }

      return res.status(200).json({
        success: true,
        message: "Payment successful.",
        payment: {
          appointmentId: appointment.id,
          reference: appointment.paymentReference,
          status: "COMPLETED",
          appointmentStatus: "CONFIRMED",
        },
      });
    }

    if (
      status === "FAILED" ||
      status === "CANCELLED" ||
      status === "CANCELED"
    ) {
      const paymentRecord = await Payment.findOne({ where: { appointmentId: appointment.id, transactionReference: appointment.paymentReference }, transaction });
      appointment.paymentStatus = "FAILED";
      appointment.status = "PENDING";
      await appointment.save({ transaction });
      if (paymentRecord) await paymentRecord.update({ status: "FAILED", failureReason: "Provider reported a failed payment." }, { transaction });
      await transaction.commit();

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

    await transaction.rollback();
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
    if (!transaction.finished) await transaction.rollback();
    console.error("Verify payment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment.",
    });
  }
};

export const getPaymentHistory = async (req, res) => {
  try {
    const patientId = req.user.id;

    const payments = await Payment.findAll({
      where: { patientId },
      include: [
        {
          model: Appointment,
          as: "appointment",
          include: [
            {
              model: User,
              as: "doctor",
              attributes: ["id", "name", "specialty"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      success: true,
      payments: payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        paymentMethod: payment.paymentMethod,
        transactionReference: payment.transactionReference,
        status: payment.status,
        paidAt: payment.paidAt,
        failureReason: payment.failureReason,
        createdAt: payment.createdAt,
        appointmentId: payment.appointmentId,
        appointment: payment.appointment
          ? {
              id: payment.appointment.id,
              appointmentDate: payment.appointment.appointmentDate,
              appointmentTime: payment.appointment.appointmentTime,
              consultationType: payment.appointment.consultationType,
              doctor: payment.appointment.doctor
                ? {
                    id: payment.appointment.doctor.id,
                    name: payment.appointment.doctor.name,
                    specialty: payment.appointment.doctor.specialty,
                  }
                : null,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("Get payment history error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load payment history.",
    });
  }
};

export const getPaymentReceipt = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { id } = req.params;

    const payment = await Payment.findOne({
      where: { id, patientId },
      include: [
        {
          model: Appointment,
          as: "appointment",
          include: [
            {
              model: User,
              as: "doctor",
              attributes: ["id", "name", "specialty"],
            },
          ],
        },
      ],
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      payment: {
        id: payment.id,
        receiptNumber: payment.transactionReference || `PAYMENT-${payment.id}`,
        amount: payment.amount,
        currency: payment.currency,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        transactionReference: payment.transactionReference,
        providerReference: payment.providerReference,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        appointment: payment.appointment
          ? {
              id: payment.appointment.id,
              appointmentDate: payment.appointment.appointmentDate,
              appointmentTime: payment.appointment.appointmentTime,
              consultationType: payment.appointment.consultationType,
              doctor: payment.appointment.doctor
                ? {
                    id: payment.appointment.doctor.id,
                    name: payment.appointment.doctor.name,
                    specialty: payment.appointment.doctor.specialty,
                  }
                : null,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Get payment receipt error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load this payment receipt.",
    });
  }
};
