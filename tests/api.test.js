const request = require("supertest");
const app = require("../index"); // Adjust if your Express app is exported elsewhere

let customerToken,
  supplierToken,
  adminToken,
  transporterToken,
  productId,
  orderId;

describe("Crackers E-commerce API", () => {
  // Health Check
  it("should return API health status", async () => {
    const res = await request(app).get("/health");
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("OK");
  });

  // Authentication
  it("should register a new customer", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test Customer",
      email: "testcustomer@example.com",
      phoneNumber: "+919876543210",
      role: "customer",
      password: "password123",
      whatsappNumber: "+919876543210",
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.user).toBeDefined();
    customerToken = res.body.token;
  });

  it("should login as customer", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "testcustomer@example.com",
      password: "password123",
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
    customerToken = res.body.token;
  });

  // Products
  it("should get products", async () => {
    const res = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.products)).toBe(true);
    if (res.body.products.length > 0) productId = res.body.products[0].id;
  });

  // Orders
  it("should create a new order", async () => {
    if (!productId) return;
    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        selectedSupplier: "supplier-id", // Replace with actual supplier id
        items: [{ productId, quantity: 1 }],
        customerDetails: {
          name: "Test Customer",
          mobileNumber: "+919876543210",
          whatsappNumber: "+919876543210",
          email: "testcustomer@example.com",
          district: "Chennai",
          taluk: "T Nagar",
          pickupPoint: "Central Mall",
        },
      });
    expect(res.statusCode).toBe(200);
    expect(res.body.order).toBeDefined();
    orderId = res.body.order.orderId;
  });

  // Account
  it("should get current user profile", async () => {
    const res = await request(app)
      .get("/api/account/me")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.email).toBe("testcustomer@example.com");
  });

  // Contact
  it("should submit contact form", async () => {
    const res = await request(app).post("/api/contact").send({
      name: "Test Customer",
      email: "testcustomer@example.com",
      subject: "Product Inquiry",
      message: "I want to know about your products.",
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/submitted/i);
  });

  // Add more tests for supplier, admin, transporter, etc. as needed
});
