export const errorHandler = (err, req, res, next) => {
  console.error(err.stack)

  // Sequelize validation errors
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map(e => ({ field: e.path, message: e.message }))
    return res.status(400).json({ success: false, message: 'Erro de validação', errors })
  }

  // Sequelize unique constraint errors
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors[0]?.path || 'campo'
    return res.status(409).json({ success: false, message: `Valor duplicado no campo: ${field}` })
  }

  const status = err.status || 500
  const message = err.message || 'Erro interno do servidor'

  res.status(status).json({
    success: false,
    status,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  })
}
