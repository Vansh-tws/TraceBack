import {
  createLostItemReport,
  getLostItemById,
  listMyLostItems,
  updateMyLostItem,
} from '../services/items.service.js';

export async function createLostItem(req, res, next) {
  try {
    const item = await createLostItemReport({
      user: req.user,
      data: req.body,
      files: req.files || [],
      ipAddress: req.ip || null,
    });

    return res.status(201).json({
      success: true,
      item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyLostItems(req, res, next) {
  try {
    const items = await listMyLostItems(req.user.id, {
      status: req.query.status,
      category: req.query.category,
    });

    return res.json({
      success: true,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getLostItem(req, res, next) {
  try {
    const item = await getLostItemById({
      id: req.params.id,
      user: req.user,
    });

    return res.json({
      success: true,
      item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateLostItem(req, res, next) {
  try {
    const item = await updateMyLostItem({
      id: req.params.id,
      user: req.user,
      data: req.body,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      item,
    });
  } catch (err) {
    return next(err);
  }
}
