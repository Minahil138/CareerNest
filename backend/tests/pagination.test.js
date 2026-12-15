import test from "node:test";
import assert from "node:assert/strict";
import { getPagination, hasPagination, paginatedResponse } from "../utils/pagination.js";

function responseStub() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("pagination defaults to page one with ten records", () => {
  const pagination = getPagination({ query: {} }, responseStub());
  assert.deepEqual(pagination, { page: 1, pageSize: 10, start: 0, end: 9 });
});

test("pagination calculates offsets for supported page sizes", () => {
  const pagination = getPagination({ query: { page: "3", pageSize: "20" } }, responseStub());
  assert.deepEqual(pagination, { page: 3, pageSize: 20, start: 40, end: 59 });
});

test("pagination rejects unsupported sizes and invalid pages", () => {
  for (const query of [{ pageSize: "100" }, { page: "0" }, { page: "1.5" }]) {
    const response = responseStub();
    assert.equal(getPagination({ query }, response), null);
    assert.equal(response.statusCode, 400);
  }
});

test("pagination metadata includes total pages and legacy requests stay unpaginated", () => {
  assert.deepEqual(paginatedResponse(["row"], 21, {
    page: 2,
    pageSize: 10,
  }), { items: ["row"], total: 21, page: 2, pageSize: 10, totalPages: 3 });
  assert.equal(hasPagination({ query: {} }), false);
  assert.equal(hasPagination({ query: { page: "1" } }), true);
  assert.equal(hasPagination({ query: { search: "engineer" } }), true);
});
