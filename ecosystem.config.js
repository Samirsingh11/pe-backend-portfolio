module.exports = {
  apps: [
    {
      name: 'yap-prod0',
      script: 'dist/src/main.js',
      instances: 2,
      exec_mode: 'fork',
      increment_var: 'PORT',
      env: {
        PORT: '3000',
        ENV: 'prod',
      },
      max_memory_restart: '2300M',
    },
  ],
};
