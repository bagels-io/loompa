// PM2 process for bagels-prod (deploy.sh starts or reloads it).
// PORT: the port in this site's bagels-io/infra file (sites/<domain>.yml, `app.port`).
module.exports = {
  apps: [
    {
      name: "loompa",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: `start -p ${process.env.PORT || 3292} -H 127.0.0.1`,
      env: { NODE_ENV: "production" },
      max_memory_restart: "600M",
    },
  ],
};
