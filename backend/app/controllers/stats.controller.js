const statsService = require("../services/stats.service");

exports.getOverview = async (req, res, next) => {
    try {
        const result = await statsService.getOverview(req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
