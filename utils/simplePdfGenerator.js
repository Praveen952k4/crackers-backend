const PDFDocument = require("pdfkit");
const path = require("path");

class SimplePDFGenerator {
  async generateInvoicePDF(order) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks = [];

        // Try to register and use the NotoSans font
        try {
          const fontPath = path.join(
            __dirname,
            "templates",
            "NotoSans-Regular.ttf"
          );
          doc.registerFont("NotoSans", fontPath);
          doc.font("NotoSans");
        } catch (fontError) {
          console.warn(
            "NotoSans font not found, using default font:",
            fontError.message
          );
          // Fall back to default font if NotoSans is not available
        }

        // Collect PDF chunks
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        // Header
        this.addHeader(doc, order);

        // Customer and Order Info
        this.addCustomerInfo(doc, order);

        // Items Table
        this.addItemsTable(doc, order);

        // Totals
        this.addTotals(doc, order);

        // Footer
        this.addFooter(doc, order);

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }
  addHeader(doc, order) {
    const pageWidth = doc.page.width - 100;

    // Company Logo/Name
    doc.fontSize(24).fillColor("#e74c3c").text("CrackersCraze", 50, 50);

    // Invoice Title and Number
    doc
      .fontSize(28)
      .fillColor("#2c3e50")
      .text("INVOICE", pageWidth - 150, 50, { width: 150, align: "right" });

    doc
      .fontSize(14)
      .fillColor("#7f8c8d")
      .text(`#${order.orderCode}`, pageWidth - 150, 85, {
        width: 150,
        align: "right",
      });

    // Line separator
    doc
      .moveTo(50, 120)
      .lineTo(pageWidth + 50, 120)
      .strokeColor("#e74c3c")
      .lineWidth(3)
      .stroke();

    return 140; // Return Y position for next section
  }

  addCustomerInfo(doc, order) {
    let yPos = 150;

    // Bill To section
    doc.fontSize(14).fillColor("#2c3e50").text("BILL TO:", 50, yPos);

    yPos += 20;
    doc.fontSize(12).fillColor("#333").text(`${order.customerName}`, 50, yPos);

    if (order.customerEmail) {
      yPos += 15;
      doc.text(`Email: ${order.customerEmail}`, 50, yPos);
    }

    yPos += 15;
    doc.text(`Phone: ${order.customerMobile}`, 50, yPos);

    if (order.customerWhatsapp) {
      yPos += 15;
      doc.text(`WhatsApp: ${order.customerWhatsapp}`, 50, yPos);
    }

    yPos += 20;
    doc.text("Delivery Address:", 50, yPos);
    yPos += 15;
    doc.text(order.deliveryAddress, 50, yPos, { width: 200 });

    // Invoice Info section (right side)
    let rightYPos = 150;
    doc.fontSize(14).fillColor("#2c3e50").text("INVOICE INFO:", 350, rightYPos);

    rightYPos += 20;
    doc
      .fontSize(12)
      .fillColor("#333")
      .text(
        `Invoice Date: ${new Date(order.createdAt).toLocaleDateString(
          "en-IN"
        )}`,
        350,
        rightYPos
      );

    rightYPos += 15;
    doc.text(`Order Status: ${order.status.toUpperCase()}`, 350, rightYPos);

    rightYPos += 15;
    doc.text(
      `Payment Status: ${order.paymentStatus.toUpperCase()}`,
      350,
      rightYPos
    );

    if (order.paymentMode) {
      rightYPos += 15;
      doc.text(`Payment Mode: ${order.paymentMode}`, 350, rightYPos);
    }

    return Math.max(yPos + 40, rightYPos + 40);
  }

  addItemsTable(doc, order) {
    let yPos = 300;
    const tableTop = yPos;
    const itemCodeX = 50;
    const descriptionX = 150;
    const quantityX = 350;
    const priceX = 420;
    const totalX = 500;

    // Table header
    doc.fontSize(12).fillColor("#fff").rect(50, yPos, 500, 25).fill("#34495e");

    doc
      .fillColor("#fff")
      .text("Item", itemCodeX + 5, yPos + 8)
      .text("Description", descriptionX + 5, yPos + 8)
      .text("Qty", quantityX + 5, yPos + 8)
      .text("Price", priceX + 5, yPos + 8)
      .text("Total", totalX + 5, yPos + 8);

    yPos += 25;

    // Table rows
    doc.fillColor("#333");
    order.items.forEach((item, index) => {
      const itemTotal = item.price * item.quantity;

      // Alternate row colors
      if (index % 2 === 1) {
        doc.rect(50, yPos, 500, 20).fill("#f8f9fa");
      }

      doc
        .fillColor("#333")
        .fontSize(10)
        .text(item.product.name, itemCodeX + 5, yPos + 5, {
          width: 90,
          ellipsis: true,
        })
        .text(
          item.product.productCategory?.name || "",
          descriptionX + 5,
          yPos + 5,
          { width: 90 }
        )
        .text(item.quantity.toString(), quantityX + 5, yPos + 5)
        .text(`₹ ${item.price.toFixed(2)}`, priceX + 5, yPos + 5)
        .text(`₹ ${itemTotal.toFixed(2)}`, totalX + 5, yPos + 5);

      yPos += 20;
    });

    // Table border
    doc
      .rect(50, tableTop, 500, yPos - tableTop)
      .strokeColor("#ddd")
      .stroke();

    return yPos + 20;
  }

  addTotals(doc, order) {
    let yPos = 450;
    const totalBoxX = 350;
    const totalBoxWidth = 200;

    // Totals box
    doc.rect(totalBoxX, yPos, totalBoxWidth, 80).strokeColor("#ddd").stroke();

    yPos += 15;
    doc
      .fontSize(11)
      .fillColor("#333")
      .text("Subtotal:", totalBoxX + 10, yPos)
      .text(
        `₹ ${order.subtotal.toFixed(2)}`,
        totalBoxX + totalBoxWidth - 80,
        yPos
      );

    if (order.couponCode && order.discount > 0) {
      yPos += 15;
      doc
        .text(`Coupon (${order.couponCode}):`, totalBoxX + 10, yPos)
        .text(
          `- ₹ ${order.discount.toFixed(2)}`,
          totalBoxX + totalBoxWidth - 80,
          yPos
        );
    }

    // Add delivery charge
    yPos += 15;
    doc
      .text("Delivery Charge:", totalBoxX + 10, yPos)
      .text(
        `₹ ${(order.deliveryCharge || 0).toFixed(2)}`,
        totalBoxX + totalBoxWidth - 80,
        yPos
      );

    yPos += 20;
    doc
      .fontSize(14)
      .fillColor("#2c3e50")
      .rect(totalBoxX, yPos - 5, totalBoxWidth, 25)
      .fill("#2c3e50")
      .fillColor("#fff")
      .text("Total Amount:", totalBoxX + 10, yPos + 5)
      .text(
        `₹ ${order.totalAmount.toFixed(2)}`,
        totalBoxX + totalBoxWidth - 80,
        yPos + 5
      );

    return yPos + 40;
  }

  addFooter(doc, order) {
    const yPos = doc.page.height - 100;

    // Supplier info if available
    if (order.items.length > 0) {
      // Get all unique suppliers from order items
      const suppliers = order.items
        .map((item) => item.supplier)
        .filter((supplier) => supplier)
        .reduce((unique, supplier) => {
          const exists = unique.find((s) => s.shopName === supplier.shopName);
          if (!exists) {
            unique.push(supplier);
          }
          return unique;
        }, []);

      if (suppliers.length > 0) {
        const supplier = suppliers[0]; // Use first supplier for display
        doc
          .fontSize(10)
          .fillColor("#7f8c8d")
          .text("Supplier Information:", 50, yPos - 60);

        doc
          .fontSize(9)
          .text(`${supplier.shopName} - ${supplier.shopAddress}`, 50, yPos - 45)
          .text(
            `Active Years: ${supplier.activeYears} | Rating: ${
              supplier.rating || "N/A"
            }/5`,
            50,
            yPos - 30
          );

        if (supplier.brandsProvided && supplier.brandsProvided.length > 0) {
          doc.text(
            `Brands: ${supplier.brandsProvided.join(", ")}`,
            50,
            yPos - 15
          );
        }
      }
    }

    // Footer
    doc
      .fontSize(12)
      .fillColor("#2c3e50")
      .text("Thank you for your business!", 50, yPos, {
        align: "center",
        width: 500,
      });

    doc
      .fontSize(9)
      .fillColor("#7f8c8d")
      .text(
        "For any queries, please contact our customer support.",
        50,
        yPos + 15,
        { align: "center", width: 500 }
      )
      .text(
        `Generated on ${new Date().toLocaleDateString(
          "en-IN"
        )} | This is a computer-generated invoice.`,
        50,
        yPos + 30,
        { align: "center", width: 500 }
      );
  }
}

module.exports = new SimplePDFGenerator();
