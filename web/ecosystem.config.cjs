// PM2 process for bagels-prod (deploy.sh starts or reloads it). Lives in web/; the app runs from here.
// PORT: the port in this site's bagels-io/infra file (sites/<domain>.yml, `app.port`).

module.exports = {
  apps: [
    {
      name: "loompa",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: `start -p ${process.env.PORT || 3292} -H 127.0.0.1`,
      env: {
        NODE_ENV: "production",
        // The database stays in the site folder's data/ (not web/data/), so it survives the move.
        DATA_DIR: `${__dirname}/../data`,
      },
      max_memory_restart: "600M",
    },
  ],
};
