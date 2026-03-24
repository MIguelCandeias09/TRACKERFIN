export const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = [
      'name', 'phone', 'emergencyContactName',
      'emergencyContactPhone', 'emergencyContactEmail',
      'notificationsEnabled',
    ]

    const updates = {}
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field]
      }
    }

    await req.user.update(updates)

    res.json({ success: true, data: { user: req.user.toSafeJSON() } })
  } catch (error) {
    next(error)
  }
}

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validatedData

    const isMatch = await req.user.comparePassword(currentPassword)
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Password atual incorreta' })
    }

    await req.user.update({ password: newPassword })

    res.json({ success: true, message: 'Password alterada com sucesso' })
  } catch (error) {
    next(error)
  }
}
