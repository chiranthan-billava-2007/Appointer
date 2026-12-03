import mongoose from "mongoose";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";

/**
 * Admin-only: permanently delete a patient or doctor account.
 * - Upcoming appointments involving the user are cancelled (status change, kept for audit).
 * - A doctor's linked profile is removed together with the login account.
 * - Admin accounts cannot be deleted through the API, and admins cannot delete themselves.
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (id === req.user.id) {
      return res.status(400).json({ message: "You cannot delete your own admin account." });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(403).json({ message: "Admin accounts cannot be deleted from the portal." });
    }

    const doctorProfile = user.role === "doctor" ? await Doctor.findOne({ user: user._id }) : null;

    const involvesUser = [{ patient: user._id }];
    if (doctorProfile) involvesUser.push({ doctor: doctorProfile._id });

    // Cancel (not delete) upcoming appointments so the audit trail is preserved and slots are released.
    const cancelled = await Appointment.updateMany(
      { status: "upcoming", $or: involvesUser },
      { $set: { status: "cancelled" } }
    );

    if (doctorProfile) {
      await Doctor.deleteOne({ _id: doctorProfile._id });
    }
    await User.deleteOne({ _id: user._id });

    res.json({
      message: "User deleted successfully",
      cancelledAppointments: cancelled.modifiedCount,
      deletedDoctorProfile: Boolean(doctorProfile),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
