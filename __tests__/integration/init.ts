import * as connectSdk from "../../src";

// eslint-disable-next-line @typescript-eslint/no-require-imports
export const config = require("../config.json");

const client = connectSdk.init({
  host: config.apiEndpoint.host,
  scheme: config.apiEndpoint.scheme,
  port: config.apiEndpoint.port,
  enableLogging: config.enableLogging, // defaults to false
  apiKeyId: config.apiKeyId,
  secretApiKey: config.secretApiKey,
  integrator: config.integrator,
  proxy: config.proxy
});

export default client;
