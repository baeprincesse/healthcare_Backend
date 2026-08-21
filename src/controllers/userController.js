import User from "../user/user.model.js";
import bcrypt from "bcrypt";

 const registerUser = async (req, res) => {
    try {
        const { name, email, phone, password, confirm } = req.body;
        if (!name || !email || !phone || !password || !confirm) {
            return res.status(400).json({ message: "All fields are required" });
        }
        if(email.length < 5 || !email.includes("@") || !email.includes("gmail")) {
            return res.status(400).json({ message: "Invalid email address" });
        }
        if(phone.length <9 || !phone.startsWith("+237")) {
            return res.status(400).json({ message: "Invalid phone number" });
        }
        if (password.length <6) {
            return res.status(400).json({ message: "Password must be at least 6 characters long" });
        }
        if (password !== confirm) {
            return res.status(400).json({
                message: "Passwords do not match"
            });
        }
         const hashedPassword = await bcrypt.hash(password, 10);
         console.log(email)
         const existEmail= await User.findOne({ where: { email } });
         console.log(existEmail)
        if(existEmail) {
            return res.status(409).json({ message: "Email already exists" });
        }
        const user = await User.create({ name, email, phone, password:hashedPassword, confirm });

        await user.save();
        res.status(201).json({message: "User registered successfully", user });
    } catch (error) {
        res.status(400).json({ message: "Error registering user",error });
    }
}
export default registerUser;

