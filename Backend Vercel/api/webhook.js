const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb, saveDb } = require('../utils/database');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      webhookSecret
    );
  } catch (err) {
    console.error('Erro na verificação do webhook:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    const db = await getDb();

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const userId = session.metadata.userId;

        if (!userId) {
          console.error('userId não encontrado nos metadados');
          break;
        }

        if (!db.users) db.users = {};
        db.users[userId] = {
          premium: true,
          email: session.customer_email,
          paymentId: session.payment_intent,
          sessionId: session.id,
          amount: session.amount_total / 100,
          currency: session.currency,
          activatedAt: new Date().toISOString(),
          status: 'active'
        };

        if (db.pending && db.pending[session.id]) {
          delete db.pending[session.id];
        }

        if (!db.logs) db.logs = [];
        db.logs.push({
          type: 'payment.success',
          userId,
          sessionId: session.id,
          timestamp: new Date().toISOString()
        });

        await saveDb(db);

        console.log(`✅ Premium ativado para ${userId}`);
        break;
      }

      case 'checkout.session.expired': {
        const session = event.data.object;
        
        if (db.pending && db.pending[session.id]) {
          delete db.pending[session.id];
          await saveDb(db);
        }

        console.log(`⏱️ Sessão expirada: ${session.id}`);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object;
        
        if (!db.logs) db.logs = [];
        db.logs.push({
          type: 'payment.failed',
          paymentId: paymentIntent.id,
          error: paymentIntent.last_payment_error?.message,
          timestamp: new Date().toISOString()
        });

        await saveDb(db);

        console.log(`❌ Pagamento falhou: ${paymentIntent.id}`);
        break;
      }

      default:
        console.log(`Evento não tratado: ${event.type}`);
    }

    res.status(200).json({ received: true });

  } catch (error) {
    console.error('Erro ao processar webhook:', error);
    res.status(500).json({ error: 'Erro ao processar webhook' });
  }
};