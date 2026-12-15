import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import * as https from "https";
import nock from "nock";
import { SdkContext } from "../../../src/model";
import * as connection from "../../../src/utils/connection";
import { newSdkContext } from "../../../src/utils/context";

describe("connection logging", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const capturedLogs: { level: string; message: any }[] = [];
  const logger = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    info: (message: any): void => {
      capturedLogs.push({ level: "info", message: message });
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    warn: (message: any): void => {
      capturedLogs.push({ level: "warn", message: message });
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: (message: any): void => {
      capturedLogs.push({ level: "error", message: message });
    }
  };
  let sdkContext: SdkContext;

  beforeAll(() => {
    sdkContext = newSdkContext({
      host: "test",
      scheme: "http",
      port: 80,
      enableLogging: true,
      logger: logger,
      apiKeyId: "dummy",
      secretApiKey: "dummy",
      integrator: "dummy"
    });
  });
  beforeEach(() => {
    capturedLogs.length = 0;
  });
  afterAll(() => {
    // nock patches the http modules of the process, which are shared by all test files running in the same worker
    nock.cleanAll();
    nock.restore();
  });

  describe("for sendJSON", () => {
    test("with no request body", () =>
      new Promise<void>((resolve, reject) => {
        const path = "/no-request-body";
        nock("http://test").get(path).reply(200, {
          id: 1
        });
        const options: https.RequestOptions = {
          host: "test",
          protocol: "http:",
          port: 80,
          method: "GET",
          path: path
        };

        connection.sendJSON(options, null, sdkContext, (error, response) => {
          try {
            expect(error).toBeNull();
            expect(response).not.toBeNull();

            // Only request logging is performed' response logging is done when the output is consumed
            expect(capturedLogs.length).toBe(1);
            expect(capturedLogs[0].level).toBe("info");
            expect(capturedLogs[0].message).toMatch(new RegExp(`Request with Message ID: .*, GET to ${path}, headers: .*, body: `, "s"));

            response!.on("end", resolve);
          } catch (e) {
            reject(e);
          }
        });
      }));

    test("with request body", () =>
      new Promise<void>((resolve, reject) => {
        const path = "/request-body";
        nock("http://test").post(path).reply(200, {
          id: 1
        });
        const options: https.RequestOptions = {
          host: "test",
          protocol: "http:",
          port: 80,
          method: "POST",
          path: path
        };

        const postData = {
          id: 1
        };
        const postDataString = JSON.stringify(postData, null, 2);
        connection.sendJSON(options, postData, sdkContext, (error, response) => {
          try {
            expect(error).toBeNull();
            expect(response).not.toBeNull();

            // Only request logging is performed' response logging is done when the output is consumed
            expect(capturedLogs.length).toBe(1);
            expect(capturedLogs[0].level).toBe("info");
            expect(capturedLogs[0].message).toMatch(new RegExp(`Request with Message ID: .*, POST to ${path}, headers: .*, body: ${postDataString}`, "s"));

            response!.on("end", resolve);
          } catch (e) {
            reject(e);
          }
        });
      }));
  });

  test("for sendMultipart", () =>
    new Promise<void>((resolve, reject) => {
      const path = "/multipart";
      nock("http://test").post(path).reply(200, {
        id: 1
      });
      const options: https.RequestOptions = {
        host: "test",
        protocol: "http:",
        port: 80,
        method: "POST",
        path: path
      };

      const postData = {
        value: "foo"
      };
      connection.sendMultipart(options, postData, "boundary", sdkContext, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).not.toBeNull();

          // Only request logging is performed' response logging is done when the output is consumed
          expect(capturedLogs.length).toBe(1);
          expect(capturedLogs[0].level).toBe("info");
          expect(capturedLogs[0].message).toMatch(new RegExp(`Request with Message ID: .*, POST to ${path}, headers: .*, body: <binary data>`, "s"));

          response!.on("end", resolve);
        } catch (e) {
          reject(e);
        }
      });
    }));

  test("with no response body", () =>
    new Promise<void>((resolve, reject) => {
      const path = "/no-response-body";
      nock("http://test").get(path).reply(204);
      const options: https.RequestOptions = {
        host: "test",
        protocol: "http:",
        port: 80,
        method: "GET",
        path: path
      };

      connection.sendJSON(options, null, sdkContext, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).not.toBeNull();

          response!.on("end", () => {
            try {
              expect(capturedLogs.length).toBe(2);

              const requestRegex = new RegExp(`Request with Message ID: (.*), GET to ${path}, headers: .*, body: `, "s");
              expect(capturedLogs[0].level).toBe("info");
              expect(capturedLogs[0].message).toMatch(requestRegex);

              const messageId = requestRegex.exec(capturedLogs[0].message)![1];
              expect(capturedLogs[1].level).toBe("info");
              expect(capturedLogs[1].message).toMatch(new RegExp(`Response from Message ID: ${messageId}, status: 204, headers: .*, body: `, "s"));

              resolve();
            } catch (e) {
              reject(e);
            }
          });
        } catch (e) {
          reject(e);
        }
      });
    }));

  test("with JSON response body", () =>
    new Promise<void>((resolve, reject) => {
      const path = "/json-response-body";
      const responseBody = {
        id: 1
      };
      nock("http://test").get(path).reply(200, responseBody);
      const options: https.RequestOptions = {
        host: "test",
        protocol: "http:",
        port: 80,
        method: "GET",
        path: path
      };

      const responseBodyString = JSON.stringify(responseBody, null, 2);
      connection.sendJSON(options, null, sdkContext, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).not.toBeNull();

          response!.on("end", () => {
            try {
              expect(capturedLogs.length).toBe(2);

              const requestRegex = new RegExp(`Request with Message ID: (.*), GET to ${path}, headers: .*, body: `, "s");
              expect(capturedLogs[0].level).toBe("info");
              expect(capturedLogs[0].message).toMatch(requestRegex);

              const messageId = requestRegex.exec(capturedLogs[0].message)![1];
              expect(capturedLogs[1].level).toBe("info");
              expect(capturedLogs[1].message).toMatch(new RegExp(`Response from Message ID: ${messageId}, status: 200, headers: .*, body: ${responseBodyString}`, "s"));

              resolve();
            } catch (e) {
              reject(e);
            }
          });
        } catch (e) {
          reject(e);
        }
      });
    }));

  test("with binary response body", () =>
    new Promise<void>((resolve, reject) => {
      const path = "/binary-response-body";
      const responseBody = "Test response";
      const contentLength = responseBody.length;
      const contentType = "application/octet-stream";
      const filename = "file.txt";
      nock("http://test")
        .get(path)
        .reply(200, responseBody, {
          "Content-Type": contentType,
          "Content-Length": contentLength.toString(),
          "Content-Disposition": `attachment; filename="${filename}"`
        });
      const options: https.RequestOptions = {
        host: "test",
        protocol: "http:",
        port: 80,
        method: "GET",
        path: path
      };

      connection.sendJSON(options, null, sdkContext, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).not.toBeNull();

          // No JSON response, so the data must be read explicitly
          let data = "";
          response!.on("data", chunk => {
            data += chunk;
          });
          response!.on("end", () => {
            try {
              expect(capturedLogs.length).toBe(2);

              const requestRegex = new RegExp(`Request with Message ID: (.*), GET to ${path}, headers: .*, body: `, "s");
              expect(capturedLogs[0].level).toBe("info");
              expect(capturedLogs[0].message).toMatch(requestRegex);

              const messageId = requestRegex.exec(capturedLogs[0].message)![1];
              expect(capturedLogs[1].level).toBe("info");
              expect(capturedLogs[1].message).toMatch(new RegExp(`Response from Message ID: ${messageId}, status: 200, headers: .*, body: <binary content>`, "s"));

              expect(data).toBe(responseBody);

              resolve();
            } catch (e) {
              reject(e);
            }
          });
        } catch (e) {
          reject(e);
        }
      });
    }));

  test("with error", () =>
    new Promise<void>((resolve, reject) => {
      const path = "/error";
      const errorMessage = "Unknown error occurred";
      nock("http://test").get(path).replyWithError(errorMessage);
      const options: https.RequestOptions = {
        host: "test",
        protocol: "http:",
        port: 80,
        method: "GET",
        path: path
      };

      connection.sendJSON(options, null, sdkContext, (error, response) => {
        try {
          expect(error).not.toBeNull();
          expect(response).toBeNull();

          expect(capturedLogs.length).toBe(2);

          const requestRegex = new RegExp(`Request with Message ID: (.*), GET to ${path}, headers: .*, body: `, "s");
          expect(capturedLogs[0].level).toBe("info");
          expect(capturedLogs[0].message).toMatch(requestRegex);

          const messageId = requestRegex.exec(capturedLogs[0].message)![1];
          const errorString = JSON.stringify(error);
          expect(capturedLogs[1].level).toBe("error");
          // Space between ID: and the message id is indeed missing...
          expect(capturedLogs[1].message).toMatch(new RegExp(`Error for Message ID:${messageId}, error: ${errorString}`, "s"));

          resolve();
        } catch (e) {
          reject(e);
        }
      });
    }));
});
