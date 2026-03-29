import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.validatedData

    const existingUser = await User.findOne({ where: { email } })
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email já registado' })
    }

    const user = await User.create({ name, email, password, phone, role: role || 'user' })
    const token = generateToken(user.id)

    res.status(201).json({
      success: true,
      data: { user: user.toSafeJSON(), token },
    })
  } catch (error) {
    next(error)
  }
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.validatedData

    const user = await User.findOne({ where: { email } })
    if (!user) {
      return res.status(401).json({ success: false, message: 'Credenciais inválidas' })
    }

    const isMatch = await user.comparePassword(password)
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Credenciais inválidas' })
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Conta desativada' })
    }

    const token = generateToken(user.id)

    res.json({
      success: true,
      data: { user: user.toSafeJSON(), token },
    })
  } catch (error) {
    next(error)
  }
}

export const getMe = async (req, res) => {
  res.json({ success: true, data: { user: req.user.toSafeJSON() } })
}
