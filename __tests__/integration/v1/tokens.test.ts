import { describe, expect, test } from "vitest";
import { assertSuccess } from "../../../src";
import client, { config } from "../init";

/**
 * @group integration
 */
describe("token", () => {
  test("created and deleted successfully", async () => {
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + 6);

    const expiryYear = String(expiryDate.getFullYear() % 100);
    const expiryMonth = String(expiryDate.getMonth() + 1).padStart(2, "0");

    const body = {
      paymentProductId: 1,
      card: {
        customer: {
          billingAddress: {
            countryCode: "NL"
          }
        },
        data: {
          cardWithoutCvv: {
            cardholderName: "Jan",
            issueNumber: "12",
            cardNumber: "4567350000427977",
            expiryDate: `${expiryMonth}${expiryYear}`
          }
        }
      }
    };

    const createResponse = await client.v1.tokens.create(config.merchantId, body);
    expect(createResponse.status).toBeGreaterThanOrEqual(200);
    expect(createResponse.status).toBeLessThanOrEqual(201);
    expect(createResponse.body).not.toBeNull();

    const createResponseBody = assertSuccess(createResponse).body;
    expect(createResponseBody.token).not.toBeNull();
    expect(createResponseBody.isNewToken).toBeDefined();

    if (createResponseBody.isNewToken) {
      const deleteResponse = await client.v1.tokens.remove(config.merchantId, createResponseBody.token!, {});
      expect(deleteResponse.status).toBe(204);
    }
  });
});
