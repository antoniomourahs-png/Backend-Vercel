const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb, saveDb } = require('../utils/database');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, email } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId é obrigatório' });
    }

    const db = await getDb();
    const user = db.users[userId];

    if (user && user.premium) {
      return res.status(200).json({
        success: true,
        premium: true,
        message: 'Usuário já é premium'
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'brl',
            product_data: {
              name: 'Calculadora Premium',
              description: 'Acesso vitalício aos recursos premium',
            },
            unit_amount: 1999,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `https://${req.headers.host}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `https://${req.headers.host}/cancel`,
      customer_email: email || undefined,
      metadata: {
        userId: userId,
        product: 'premium_lifetime'
      },
    });

    if (!db.pending) db.pending = {};
    db.pending[session.id] = {
      userId,
      email,
      created: new Date().toISOString()
    };
    await saveDb(db);

    return res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url,
      message: 'Sessão de pagamento criada'
    });

  } catch (error) {
    console.error('Erro ao criar pagamento:', error);
    return res.status(500).json({
      error: 'Erro ao criar pagamento',
      message: error.message
    });
  }
};