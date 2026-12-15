import { afterAll, beforeAll, describe, expect, test } from "vitest";
import nock from "nock";
import { Readable } from "stream";
import { SdkBinaryErrorResponse, SdkBinarySuccessResponse, SdkContext } from "../../../src/model";
import * as communicator from "../../../src/utils/communicator";
import { newSdkContext } from "../../../src/utils/context";

async function readAll(body: Readable): Promise<string> {
  let content = "";
  for await (const chunk of body) {
    content += chunk;
  }
  return content;
}

/**
 * @group unit:communicator
 */
describe("communicator", () => {
  const testData: [number, boolean][] = [
    [200, true],
    [404, false],
    [500, false]
  ];
  let sdkContext: SdkContext;

  beforeAll(() => {
    sdkContext = newSdkContext({
      host: "test",
      scheme: "http",
      port: 80,
      enableLogging: false,
      apiKeyId: "dummy",
      secretApiKey: "dummy",
      integrator: "dummy"
    });
  });
  afterAll(() => {
    // nock patches the http modules of the process, which are shared by all test files running in the same worker
    nock.cleanAll();
    nock.restore();
  });

  test.each(testData)("with JSON response with status %d", async (status, isSuccess) => {
    nock("http://test").get("/json").reply(status, {
      id: 1
    });

    const response = await communicator.json(
      {
        method: "GET",
        modulePath: "/json"
      },
      sdkContext
    );
    expect(response.status).toBe(status);
    expect(response.body).toHaveProperty("id", 1);
    expect(response.isSuccess).toBe(isSuccess);
    expect(response).not.toHaveProperty("file");
  });

  describe("with JSON response requested as binary response", () => {
    test("with status 200", async () => {
      nock("http://test").get("/json").reply(200, {
        id: 1
      });

      const response = await communicator.json(
        {
          method: "GET",
          modulePath: "/json",
          expectBinaryResponse: true
        },
        sdkContext
      );

      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Readable);
      expect(response.isSuccess).toBe(true);
      expect(response).toHaveProperty("file");
      const file = (response as SdkBinarySuccessResponse | SdkBinaryErrorResponse).file;
      expect(file.contentType).toBe("application/json");
      expect(file.filename).toBeNull();

      const jsonBody = JSON.parse(await readAll(response.body as Readable));
      expect(jsonBody).toHaveProperty("id", 1);
    });

    test.each(testData.slice(1))("with status %d", async (status, isSuccess) => {
      nock("http://test").get("/json").reply(status, {
        id: 1
      });

      const response = await communicator.json(
        {
          method: "GET",
          modulePath: "/json"
        },
        sdkContext
      );
      expect(response.status).toBe(status);
      expect(response.body).toHaveProperty("id", 1);
      expect(response.isSuccess).toBe(isSuccess);
      expect(response).not.toHaveProperty("file");
    });
  });

  describe.each(testData)("with binary response with status %d", (status, isSuccess) => {
    test("with full headers", async () => {
      const responseBody = "Test response";
      const contentLength = responseBody.length;
      const contentType = "application/octet-stream";
      const filename = "file.txt";

      nock("http://test")
        .get("/binary")
        .reply(status, responseBody, {
          "Content-Type": contentType,
          "Content-Length": contentLength.toString(),
          "Content-Disposition": `attachment; filename="${filename}"`
        });

      const response = await communicator.json(
        {
          method: "GET",
          modulePath: "/binary"
        },
        sdkContext
      );
      expect(response.status).toBe(status);
      expect(response.body).toBeInstanceOf(Readable);
      expect(response.isSuccess).toBe(isSuccess);
      expect(response).toHaveProperty("file");
      const file = (response as SdkBinarySuccessResponse | SdkBinaryErrorResponse).file;
      expect(file.contentType).toBe(contentType);
      expect(file.contentLength).toBe(contentLength);
      expect(file.filename).toBe(filename);

      expect(await readAll(response.body as Readable)).toBe(responseBody);
    });

    test("with minimal headers", async () => {
      const responseBody = "Test response";
      const contentType = "application/octet-stream";

      nock("http://test").get("/binary").reply(status, responseBody, {
        "Content-Type": contentType
      });

      const response = await communicator.json(
        {
          method: "GET",
          modulePath: "/binary"
        },
        sdkContext
      );
      expect(response.status).toBe(status);
      expect(response.body).toBeInstanceOf(Readable);
      expect(response.isSuccess).toBe(isSuccess);
      const file = (response as SdkBinarySuccessResponse | SdkBinaryErrorResponse).file;
      expect(file.contentType).toBe(contentType);
      expect(file.contentLength).toBeNull();
      expect(file.filename).toBeNull();

      expect(await readAll(response.body as Readable)).toBe(responseBody);
    });
  });

  test("with invalid JSON response", async () => {
    const responseBody = "Non-JSON";
    nock("http://test").get("/non-json").reply(200, responseBody);

    const error = await communicator
      .json(
        {
          method: "GET",
          modulePath: "/non-json"
        },
        sdkContext
      )
      .then(() => undefined)
      .catch(e => e);
    expect(error).not.toBeUndefined();
    expect(error.status).toBe(200);
    expect(error.body).toBe(responseBody);
    expect(error.message).toMatch(/Unexpected token .*/);
  });

  test("with error", async () => {
    const errorMessage = "Unknown error occurred";
    nock("http://test").get("/error").replyWithError(errorMessage);

    const error = await communicator
      .json(
        {
          method: "GET",
          modulePath: "/error"
        },
        sdkContext
      )
      .then(() => undefined)
      .catch(e => e);
    expect(error).not.toBeUndefined();
    expect(error.status).toBeUndefined();
    expect(error.body).toBeUndefined();
    expect(error.message).toBe(errorMessage);
  });
});
