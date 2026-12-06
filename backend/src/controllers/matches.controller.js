import {
  getMatchByIdForUser,
  listMatchesForUser,
  recomputeAllMatches,
  reviewMatch,
} from '../services/matching.service.js';

export async function getMatches(req, res, next) {
  try {
    const matches = await listMatchesForUser(req.user, {
      status: req.query.status,
      minScore: req.query.minScore,
    });

    return res.json({
      success: true,
      matches,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMatch(req, res, next) {
  try {
    const match = await getMatchByIdForUser({
      id: req.params.id,
      user: req.user,
    });

    return res.json({
      success: true,
      match,
    });
  } catch (err) {
    return next(err);
  }
}

export async function reviewMatchDecision(req, res, next) {
  try {
    const match = await reviewMatch({
      id: req.params.id,
      user: req.user,
      status: req.body.status,
      reviewNotes: req.body.reviewNotes,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      match,
    });
  } catch (err) {
    return next(err);
  }
}

export async function triggerMatchRecompute(req, res, next) {
  try {
    const summary = await recomputeAllMatches({
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      ...summary,
    });
  } catch (err) {
    return next(err);
  }
}
