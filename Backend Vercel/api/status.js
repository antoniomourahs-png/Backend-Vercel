const { getDb } = require('../utils/database');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const userId = req.method === 'GET' 
      ? req.query.userId 
      : req.body.userId;

    if (!userId) {
      return res.status(400).json({ error: 'userId é obrigatório' });
    }

    const db = await getDb();
    const user = db.users?.[userId];

    if (!user || !user.premium) {
      return res.status(200).json({
        premium: false,
        status: 'free',
        message: 'Usuário free'
      });
    }

    return res.status(200).json({
      premium: true,
      status: user.status || 'active',
      activatedAt: user.activatedAt,
      email: user.email,
      message: 'Usuário premium ativo'
    });

  } catch (error) {
    console.error('Erro ao verificar status:', error);
    return res.status(500).json({
      error: 'Erro ao verificar status',
      message: error.message
    });
  }
};