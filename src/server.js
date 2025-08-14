const App = require('./infrastructure/config/app');

const gracefulShutdown = (signal) => {
  setTimeout(() => {
    process.exit(0);
  }, 1000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  process.exit(1);
});

try {
  const app = new App();
  app.start();
} catch (error) {
  process.exit(1);
}
