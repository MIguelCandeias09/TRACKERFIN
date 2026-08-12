import { Fin } from '../models/index.js'

export const registerFin = async (req, res, next) => {
  try {
    const { finUid, name } = req.validatedData

    const existingFin = await Fin.findOne({ where: { finUid } })
    if (existingFin) {
      return res.status(409).json({ success: false, message: 'Esta quilha já está registada no sistema' })
    }

    const fin = await Fin.create({
      finUid,
      name,
      userId: req.user.id,
    })

    res.status(201).json({ success: true, data: { fin } })
  } catch (error) {
    next(error)
  }
}

// Resposta única para "não existe" e para "é de outra pessoa". Distingui-las
// deixava enumerar que `finUid` estão registados no sistema
// (relatórios_análise/03-seguranca.md § M3): bastava iterar UIDs e ler o código
// de estado. Quem emparelha legitimamente tem a quilha na mão e não precisa da
// diferença; quem está a sondar deixa de a ter.
const EMPARELHAMENTO_RECUSADO = {
  success: false,
  message: 'Não foi possível emparelhar esta quilha. Confirma o identificador.',
}

export const pairFin = async (req, res, next) => {
  try {
    const { finUid } = req.validatedData

    const fin = await Fin.findOne({ where: { finUid } })
    if (!fin) {
      return res.status(404).json(EMPARELHAMENTO_RECUSADO)
    }

    if (fin.userId && fin.userId !== req.user.id) {
      return res.status(404).json(EMPARELHAMENTO_RECUSADO)
    }

    await fin.update({ userId: req.user.id })

    res.json({ success: true, data: { fin }, message: 'Quilha emparelhada com sucesso' })
  } catch (error) {
    next(error)
  }
}

export const unpairFin = async (req, res, next) => {
  try {
    const fin = await Fin.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não encontrada' })
    }

    await fin.update({ userId: null, name: null })

    res.json({ success: true, message: 'Quilha desemparelhada com sucesso' })
  } catch (error) {
    next(error)
  }
}

export const getMyFins = async (req, res, next) => {
  try {
    const fins = await Fin.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']],
    })

    res.json({ success: true, data: { fins } })
  } catch (error) {
    next(error)
  }
}

export const updateFin = async (req, res, next) => {
  try {
    const fin = await Fin.findOne({
      where: { id: req.params.id, userId: req.user.id },
    })

    if (!fin) {
      return res.status(404).json({ success: false, message: 'Quilha não encontrada' })
    }

    const { name, status } = req.body
    if (name !== undefined) fin.name = name
    if (status !== undefined) fin.status = status
    await fin.save()

    res.json({ success: true, data: { fin } })
  } catch (error) {
    next(error)
  }
}
