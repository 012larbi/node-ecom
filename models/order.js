const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema({
  userName: { type: String, default: "Inconnu" },
  userPhone: { type: String, default: "Non fourni" },
  products: [
    {
      productId: Number,
      name: String,
      quantity: Number,
      price: Number,
      img: String
    }
  ],
  totalPrice: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Order", OrderSchema);
