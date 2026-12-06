import {
  acknowledgeFoundItemReceipt,
  createFoundItemReport,
  generateFoundItemCustodyTag,
  getFoundItemById,
  listMyFoundSubmissions,
  listRestrictedFoundInventory,
  updateFoundItemStatus,
} from '../services/items.service.js';

export async function createFoundItem(req, res, next) {
  try {
    const item = await createFoundItemReport({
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

export async function getMyFoundItems(req, res, next) {
  try {
    const items = await listMyFoundSubmissions(req.user.id);
    return res.json({
      success: true,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getFoundInventory(req, res, next) {
  try {
    const items = await listRestrictedFoundInventory({
      search: req.query.search,
      category: req.query.category,
      status: req.query.status,
      sensitivityLevel: req.query.sensitivityLevel,
      expiringSoon: req.query.expiringSoon,
    });

    return res.json({
      success: true,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getFoundItem(req, res, next) {
  try {
    const item = await getFoundItemById({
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

export async function acknowledgeFoundItem(req, res, next) {
  try {
    const item = await acknowledgeFoundItemReceipt({
      id: req.params.id,
      user: req.user,
      storageLocation: req.body.storageLocation,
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

export async function changeFoundItemStatus(req, res, next) {
  try {
    const item = await updateFoundItemStatus({
      id: req.params.id,
      user: req.user,
      status: req.body.status,
      storageLocation: req.body.storageLocation,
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

export async function getFoundItemTag(req, res, next) {
  try {
    const tag = await generateFoundItemCustodyTag({
      id: req.params.id,
      user: req.user,
    });

    return res.json({
      success: true,
      tag,
    });
  } catch (err) {
    return next(err);
  }
}
