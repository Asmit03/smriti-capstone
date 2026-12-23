import mongoose from 'mongoose'
import { PatientProfile } from '../models/PatientProfile.js'

// Loads a profile the signed-in caregiver may access, or sends 404 (same answer whether it
// does not exist or belongs to someone else, so ids can't be probed).
export async function loadMine(req, res) {
  const { id } = req.params
  const profile = mongoose.isValidObjectId(id)
    ? await PatientProfile.findOne({ _id: id, caregivers: req.user._id }).select('+pinHash')
    : null
  if (!profile) {
    res.status(404).json({ error: 'Profile not found' })
    return null
  }
  return profile
}
