const fs = require("fs");
const path = require("path");
const htmlPdf = require("html-pdf-node");

class PDFGenerator {
  constructor() {
    this.templatePath = path.join(
      __dirname,
      "templates",
      "invoice-template.html"
    );
  }

  // Simple template engine using regex replacement
  renderTemplate(template, data) {
    // Handle simple variables {{variable}}
    let rendered = template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key] || "";
    });

    // Handle nested properties {{object.property}}
    rendered = rendered.replace(/\{\{(\w+)\.(\w+)\}\}/g, (match, obj, prop) => {
      return (data[obj] && data[obj][prop]) || "";
    });

    // Handle nested properties with 3 levels {{object.property.subprop}}
    rendered = rendered.replace(
      /\{\{(\w+)\.(\w+)\.(\w+)\}\}/g,
      (match, obj, prop, subprop) => {
        return (data[obj] && data[obj][prop] && data[obj][prop][subprop]) || "";
      }
    );

    // Handle conditional blocks {{#variable}}...{{/variable}}
    rendered = rendered.replace(
      /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
      (match, key, content) => {
        if (data[key]) {
          return this.renderTemplate(content, data);
        }
        return "";
      }
    );

    // Handle conditional blocks with nested properties {{#object.property}}...{{/object.property}}
    rendered = rendered.replace(
      /\{\{#(\w+)\.(\w+)\}\}([\s\S]*?)\{\{\/\1\.\2\}\}/g,
      (match, obj, prop, content) => {
        if (data[obj] && data[obj][prop]) {
          return this.renderTemplate(content, { ...data, ...data[obj] });
        }
        return "";
      }
    );

    // Handle arrays {{#items}}...{{/items}}
    if (data.items && Array.isArray(data.items)) {
      rendered = rendered.replace(
        /\{\{#items\}\}([\s\S]*?)\{\{\/items\}\}/g,
        (match, itemTemplate) => {
          return data.items
            .map((item) => this.renderTemplate(itemTemplate, item))
            .join("");
        }
      );
    }

    return rendered;
  }

  async generateInvoicePDF(orderData) {
    try {
      // Read template
      const template = fs.readFileSync(this.templatePath, "utf-8");

      // Format data for template
      const templateData = this.formatOrderData(orderData);

      // Render template with data
      const html = this.renderTemplate(template, templateData);

      // PDF options
      const options = {
        format: "A4",
        printBackground: true,
        margin: {
          top: "20px",
          bottom: "20px",
          left: "20px",
          right: "20px",
        },
      };

      // Generate PDF
      const pdfBuffer = await htmlPdf.generatePdf({ content: html }, options);

      return pdfBuffer;
    } catch (error) {
      console.error("Error generating PDF:", error);
      throw new Error("Failed to generate invoice PDF");
    }
  }

  formatOrderData(order) {
    // Format dates
    const invoiceDate = new Date(order.createdAt).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const generatedDate = new Date().toLocaleDateString("en-IN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    // Format items with totals
    const formattedItems = order.items.map((item) => ({
      ...item,
      itemTotal: (item.price * item.quantity).toFixed(2),
    }));

    // Get supplier info
    let supplierInfo = null;
    if (order.items.length > 0 && order.items[0].supplier) {
      const supplier = order.items[0].supplier;
      supplierInfo = {
        shopName: supplier.shopName,
        shopAddress: supplier.shopAddress,
        activeYears: supplier.activeYears,
        brandsProvided: supplier.brandsProvided
          ? supplier.brandsProvided.join(", ")
          : "",
        rating: supplier.rating,
      };
    }

    return {
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerMobile: order.customerMobile,
      customerWhatsapp: order.customerWhatsapp,
      deliveryAddress: order.deliveryAddress,
      dropoffPoint: order.dropoffPoint,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMode: order.paymentMode,
      notes: order.notes,
      subtotal: order.subtotal.toFixed(2),
      discount: order.discount.toFixed(2),
      couponCode: order.couponCode,
      totalAmount: order.totalAmount.toFixed(2),
      items: formattedItems,
      supplierInfo,
      invoiceDate,
      generatedDate,
    };
  }
}

module.exports = new PDFGenerator();
