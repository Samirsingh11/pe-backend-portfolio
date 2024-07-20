module.exports = {
  apps: [
    {
      name: 'yap-prod0',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      increment_var: 'PORT',
      env: {
        PORT: '3000',
        ENV: 'dev',
      },
      max_memory_restart: '2300M',
    },
  ],
};
