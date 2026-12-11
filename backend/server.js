const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { getAiConfig } = require('./config/aiConfig');
const createApp = require('./app');

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const aiConfig = getAiConfig();
    console.log(
      `AI Configuration -> provider: ${aiConfig.aiProvider} | embeddings: ${aiConfig.embeddingProvider} | vectorDb: ${aiConfig.vectorDb}`
    );
    aiConfig.warnings.forEach((warning) => console.warn(`[AI Config Notice] ${warning}`));

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`IT Helpdesk Assistant server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
