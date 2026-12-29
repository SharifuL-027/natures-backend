import Product from "../models/Product.js";

/**
 * Populate kora cart (items.product shoho) theke live price, stock ar availability shoho view banay.
 * Cart e price save thake na, tai product er ekhonkar price ei dekhano hoy.
 *
 * Cart.findOne({ user }).populate("items.product", "name slug images variants isActive")
 */
export const buildCartView = (cart) => {
  const lines = (cart?.items || []).map((item) => {
    const product = item.product; // populate na hole ObjectId, null hole product delete hoyeche
    const variant = product?.variants?.id?.(item.variantId);

    let issue = null;
    if (!product || !product.isActive) issue = "Product ar available nei";
    else if (!variant || !variant.isActive) issue = "Ei variant ar available nei";
    else if (variant.stock < 1) issue = "Stock shesh";
    else if (variant.stock < item.quantity) issue = `Shudhu ${variant.stock}ta ache`;

    const price = variant?.price ?? 0;

    return {
      itemId: item._id,
      productId: product?._id ?? null,
      variantId: item.variantId,
      name: product?.name ?? "Unavailable product",
      slug: product?.slug ?? null,
      image: product?.images?.[0]?.url ?? null,
      variantLabel: variant?.label ?? null,
      price,
      quantity: item.quantity,
      lineTotal: issue ? 0 : price * item.quantity,
      stock: variant?.stock ?? 0,
      available: !issue,
      issue,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

  return {
    lines,
    subtotal,
    itemCount: lines.reduce((n, l) => n + (l.available ? l.quantity : 0), 0),
    hasIssues: lines.some((l) => !l.available),
  };
};

/**
 * Cart view for a cart that lives in the browser (localStorage): the client sends
 * [{ productId, variantId, quantity }] and gets live prices, stock and issues back.
 * Same line shape as buildCartView; "index" is the position in the request.
 */
export const buildViewFromItems = async (items) => {
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } }).select("name slug images variants isActive");
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const view = buildCartView({
    items: items.map((i) => ({
      product: byId.get(String(i.productId)) ?? null,
      variantId: i.variantId,
      quantity: i.quantity,
    })),
  });

  view.lines = view.lines.map((line, index) => ({
    ...line,
    index,
    productId: line.productId ?? items[index].productId,
  }));
  return view;
};