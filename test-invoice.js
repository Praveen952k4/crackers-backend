const pdfGenerator = require("./utils/pdfGenerator");

// Sample order data for testing
const sampleOrder = {
  id: "test-order-id",
  orderCode: "ORD12345678",
  customerName: "John Doe",
  customerEmail: "john@example.com",
  customerMobile: "+91 9876543210",
  customerWhatsapp: "+91 9876543210",
  deliveryAddress: "123 Main Street, City, State - 123456",
  status: "confirmed",
  paymentStatus: "paid",
  paymentMode: "COD",
  notes: "Please handle with care",
  subtotal: 1000.0,
  discount: 100.0,
  couponCode: "SAVE10",
  totalAmount: 900.0,
  createdAt: new Date(),
  dropoffPoint: {
    name: "Central Mall Pickup Point",
    address: "Central Mall, Ground Floor",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
    contactNumber: "+91 9999999999",
  },
  items: [
    {
      quantity: 2,
      price: 300.0,
      product: {
        id: "prod1",
        name: "Premium Crackers Set",
        description: "High quality crackers for celebrations",
        productCategory: {
          id: "cat1",
          name: "Festival Crackers",
        },
      },
      supplier: {
        shopName: "Fireworks Emporium",
        shopAddress: "456 Fireworks Street, Sivakasi, Tamil Nadu",
        activeYears: 15,
        brandsProvided: ["Standard", "Premium", "Deluxe"],
        rating: 4.5,
      },
    },
    {
      quantity: 1,
      price: 400.0,
      product: {
        id: "prod2",
        name: "Sparklers Pack",
        description: "Beautiful sparklers for kids",
        productCategory: {
          id: "cat2",
          name: "Sparklers",
        },
      },
      supplier: {
        shopName: "Fireworks Emporium",
        shopAddress: "456 Fireworks Street, Sivakasi, Tamil Nadu",
        activeYears: 15,
        brandsProvided: ["Standard", "Premium", "Deluxe"],
        rating: 4.5,
      },
    },
  ],
};

// Test PDF generation
async function testPDFGeneration() {
  try {
    console.log("Testing PDF generation...");

    // Check if puppeteer is installed
    try {
      const puppeteer = require("puppeteer");
      console.log("Puppeteer found");
    } catch (err) {
      console.error("Puppeteer not found:", err.message);
      return;
    }

    const pdfBuffer = await pdfGenerator.generateInvoicePDF(sampleOrder);
    console.log("PDF generated successfully!");
    console.log("PDF size:", pdfBuffer.length, "bytes");

    // Optionally save to file for manual inspection
    const fs = require("fs");
    fs.writeFileSync("./test-invoice.pdf", pdfBuffer);
    console.log("Test PDF saved as test-invoice.pdf");
  } catch (error) {
    console.error("Error testing PDF generation:", error);
  }
}

// Run test if this file is executed directly
if (require.main === module) {
  testPDFGeneration();
}

module.exports = { testPDFGeneration };
