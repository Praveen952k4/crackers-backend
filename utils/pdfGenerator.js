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

    // Handle nested properties with 4 levels {{object.property.subprop.subsubprop}}
    rendered = rendered.replace(
      /\{\{(\w+)\.(\w+)\.(\w+)\.(\w+)\}\}/g,
      (match, obj, prop, subprop, subsubprop) => {
        return (
          (data[obj] &&
            data[obj][prop] &&
            data[obj][prop][subprop] &&
            data[obj][prop][subprop][subsubprop]) ||
          ""
        );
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
    console.log(
      "Checking for items array:",
      data.items ? `Array of ${data.items.length} items` : "No items"
    );
    if (data.items && Array.isArray(data.items)) {
      console.log("Processing items array...");
      rendered = rendered.replace(
        /\{\{#items\}\}([\s\S]*?)\{\{\/items\}\}/g,
        (match, itemTemplate) => {
          console.log("Found items template block, processing...");
          console.log("Item template:", itemTemplate.substring(0, 200));
          return data.items
            .map((item, index) => {
              // For each item, create a context with item data but preserve parent context
              const itemContext = {
                ...data,
                ...item,
                index: index,
                itemIndex: index + 1,
              };
              // Remove items from item context to avoid conflicts
              delete itemContext.items;
              console.log(
                `Item ${index} context keys:`,
                Object.keys(itemContext)
              );
              const rendered = this.renderTemplate(itemTemplate, itemContext);
              console.log(
                `Item ${index} rendered result:`,
                rendered.substring(0, 100)
              );
              return rendered;
            })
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

      // Debug: Log formatted items structure
      console.log(
        "Formatted items:",
        JSON.stringify(templateData.items, null, 2)
      );

      // Render template with data
      const html = this.renderTemplate(template, templateData);

      // Debug: Save the rendered HTML to see what's happening
      fs.writeFileSync(path.join(__dirname, "../debug-invoice.html"), html);
      console.log("Debug HTML saved to debug-invoice.html");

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

    // Format items with totals and flatten nested objects
    const formattedItems = order.items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      productId: item.productId,
      quantity: item.quantity,
      price: item.price.toFixed(2),
      supplierId: item.supplierId,
      itemTotal: (item.price * item.quantity).toFixed(2),
      product: {
        id: item.product.id,
        name: item.product.name,
        description: item.product.description,
        image: item.product.image,
        originalMRP: item.product.originalMRP,
        sellingPrice: item.product.sellingPrice,
        productCategory: item.product.productCategory || { name: "N/A" },
      },
      supplier: {
        id: item.supplier.id,
        shopName: item.supplier.shopName,
        shopAddress: item.supplier.shopAddress,
        activeYears: item.supplier.activeYears,
        brandsProvided: item.supplier.brandsProvided,
        rating: item.supplier.rating,
        user: item.supplier.user,
      },
    }));

    // Get supplier info - collect all unique suppliers
    let supplierInfo = null;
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
        // For simplicity, use the first supplier info, but we could concatenate multiple
        const supplier = suppliers[0];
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
      deliveryCharge: (order.deliveryCharge || 0).toFixed(2),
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
