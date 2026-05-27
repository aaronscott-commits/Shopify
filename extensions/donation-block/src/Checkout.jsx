import '@shopify/ui-extensions/preact';
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";

const PENNY_VARIANT_GID = "gid://shopify/ProductVariant/54807018504516";

const CUSTOM_VARIANTS = [
  { gid: "gid://shopify/ProductVariant/54806612574532", price: 1.00, label: "£1" },
  { gid: "gid://shopify/ProductVariant/54807028597060", price: 5.00, label: "£5" },
  { gid: "gid://shopify/ProductVariant/54807037313348", price: 10.00, label: "£10" },
  { gid: "gid://shopify/ProductVariant/54807037346116", price: 25.00, label: "£25" },
  { gid: "gid://shopify/ProductVariant/54807037378884", price: 50.00, label: "£50" },
];

const DONATION_TAG = "donation-product";

function getRoundUpAmount(total) {
  if (total <= 0) return 0;
  if (total < 10) {
    const rounded = Math.ceil(total);
    return rounded === total ? 1 : parseFloat((rounded - total).toFixed(2));
  }
  if (total < 100) {
    const rounded = Math.ceil(total / 5) * 5;
    return rounded === total ? 5 : parseFloat((rounded - total).toFixed(2));
  }
  const rounded = Math.ceil(total / 10) * 10;
  return rounded === total ? 10 : parseFloat((rounded - total).toFixed(2));
}

function parseAmount(val) {
  if (!val) return NaN;
  return parseFloat(String(val).replace(/[^0-9.]/g, ""));
}

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const [selectedOption, setSelectedOption] = useState(null);
  const [customVariantGid, setCustomVariantGid] = useState(CUSTOM_VARIANTS[1].gid);
  const [customFreeText, setCustomFreeText] = useState("");
  const [customMode, setCustomMode] = useState("preset");
  const [customConfirmed, setCustomConfirmed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isApplied, setIsApplied] = useState(false);
  const [error, setError] = useState(null);
  const [cartTotal, setCartTotal] = useState(0);
  const [shippingAmount, setShippingAmount] = useState(null);
  const [existingLine, setExistingLine] = useState(null);
  const [heading, setHeading] = useState("Add a donation to your order");
  const [body, setBody] = useState("Your generosity transforms lives. Every penny goes directly to support people affected by leprosy around the world.");

  useEffect(() => {
    // Subtotal
    const total = parseFloat(shopify.cost.subtotalAmount.value?.amount || 0);
    setCartTotal(total);
    const unsubCost = shopify.cost.subtotalAmount.subscribe((amount) => {
      setCartTotal(parseFloat(amount?.amount || 0));
    });

    // Calculate shipping = total - subtotal
    function calcShipping() {
      const totalVal = shopify.cost.totalAmount?.value;
      const subVal = shopify.cost.subtotalAmount?.value;
      if (totalVal && subVal) {
        const shipping = parseFloat(totalVal.amount) - parseFloat(subVal.amount);
        setShippingAmount(parseFloat(shipping.toFixed(2)));
      } else {
        setShippingAmount(null);
      }
    }

    calcShipping();

    const unsubTotal = shopify.cost.totalAmount?.subscribe?.((total) => {
      const sub = shopify.cost.subtotalAmount?.value;
      if (total && sub) {
        const shipping = parseFloat(total.amount) - parseFloat(sub.amount);
        setShippingAmount(parseFloat(shipping.toFixed(2)));
      } else {
        setShippingAmount(null);
      }
    });

    // Lines
    const checkLines = (lines) => {
      const donation = lines?.find(l =>
        l.merchandise?.product?.tags?.includes(DONATION_TAG)
      );
      setExistingLine(donation || null);
      setIsApplied(!!donation);
    };
    checkLines(shopify.lines.value);
    const unsubLines = shopify.lines.subscribe(checkLines);

    // Settings
    const initialSettings = shopify.settings.value;
    if (initialSettings?.heading) setHeading(initialSettings.heading);
    if (initialSettings?.body) setBody(initialSettings.body);
    const unsubSettings = shopify.settings.subscribe((settings) => {
      if (settings?.heading) setHeading(settings.heading);
      if (settings?.body) setBody(settings.body);
    });

    return () => {
      unsubCost?.();
      unsubTotal?.();
      unsubLines?.();
      unsubSettings?.();
    };
  }, []);

  const roundUpAmount = getRoundUpAmount(cartTotal);
  const roundUpQuantity = Math.round(roundUpAmount * 100);
  const percentAmount = parseFloat((cartTotal * 0.1).toFixed(2));
  const percentQuantity = Math.round(percentAmount * 100);
  const customVariant = CUSTOM_VARIANTS.find(v => v.gid === customVariantGid);

  const freeTextAmount = parseAmount(customFreeText);
  const freeTextValid = !isNaN(freeTextAmount) && freeTextAmount >= 0.01;
  const freeTextQuantity = freeTextValid ? Math.round(freeTextAmount * 100) : 0;

  // Show postage option only when shipping is confirmed as £0
  const showPostageOption = shippingAmount !== null && shippingAmount === 0 && cartTotal > 0;
  const postageQuantity = 500;

  function getDonationLabel() {
    if (selectedOption === "roundup") return `£${roundUpAmount.toFixed(2)}`;
    if (selectedOption === "percent") return `£${percentAmount.toFixed(2)}`;
    if (selectedOption === "postage") return `£5.00`;
    if (selectedOption === "custom") {
      if (customMode === "freetext") return freeTextValid ? `£${freeTextAmount.toFixed(2)}` : null;
      return customVariant?.label || null;
    }
    return null;
  }

  function isAddDisabled() {
    if (!selectedOption || isLoading) return true;
    if (selectedOption === "custom" && !customConfirmed) return true;
    if (selectedOption === "custom" && customMode === "freetext" && !freeTextValid) return true;
    return false;
  }

  function showAddButton() {
    if (!selectedOption) return false;
    if (selectedOption === "custom" && !customConfirmed) return false;
    if (selectedOption === "custom" && customMode === "freetext" && !freeTextValid) return false;
    return true;
  }

  function handleOptionClick(option) {
    setSelectedOption(option);
    setIsApplied(false);
    setError(null);
    setCustomConfirmed(false);
    setCustomFreeText("");
    setCustomMode("preset");
  }

  async function handleApply() {
    setError(null);
    setIsLoading(true);
    try {
      if (existingLine) {
        await shopify.applyCartLinesChange({
          type: "removeCartLine",
          id: existingLine.id,
          quantity: existingLine.quantity,
        });
      }

      let result;

      if (selectedOption === "roundup") {
        result = await shopify.applyCartLinesChange({
          type: "addCartLine",
          merchandiseId: PENNY_VARIANT_GID,
          quantity: roundUpQuantity,
          attributes: [{ key: "donation_type", value: "roundup" }],
        });
      } else if (selectedOption === "percent") {
        result = await shopify.applyCartLinesChange({
          type: "addCartLine",
          merchandiseId: PENNY_VARIANT_GID,
          quantity: percentQuantity,
          attributes: [{ key: "donation_type", value: "percent" }],
        });
      } else if (selectedOption === "postage") {
        result = await shopify.applyCartLinesChange({
          type: "addCartLine",
          merchandiseId: PENNY_VARIANT_GID,
          quantity: postageQuantity,
          attributes: [{ key: "donation_type", value: "postage" }],
        });
      } else if (selectedOption === "custom") {
        if (customMode === "freetext") {
          result = await shopify.applyCartLinesChange({
            type: "addCartLine",
            merchandiseId: PENNY_VARIANT_GID,
            quantity: freeTextQuantity,
            attributes: [{ key: "donation_type", value: "custom_amount" }],
          });
        } else {
          result = await shopify.applyCartLinesChange({
            type: "addCartLine",
            merchandiseId: customVariant.gid,
            quantity: 1,
            attributes: [{ key: "donation_type", value: "custom" }],
          });
        }
      }

      if (result?.type === "success") {
        setIsApplied(true);
      } else {
        setError("Could not add donation. Please try again.");
      }
    } catch (e) {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRemove() {
    if (!existingLine) return;
    setIsLoading(true);
    try {
      await shopify.applyCartLinesChange({
        type: "removeCartLine",
        id: existingLine.id,
        quantity: existingLine.quantity,
      });
      setIsApplied(false);
      setSelectedOption(null);
      setCustomFreeText("");
      setCustomMode("preset");
      setCustomConfirmed(false);
    } finally {
      setIsLoading(false);
    }
  }

  function optionLabel(key, label) {
    return selectedOption === key ? `✓ ${label}` : label;
  }

  const donationLabel = getDonationLabel();

  return (
    <s-box border="base" border-radius="base" padding="base">
      <s-stack direction="block" gap="base">

        <s-text type="strong">{heading}</s-text>
        <s-text>{body}</s-text>

        {/* Main options */}
        <s-stack direction="block" gap="base">
          <s-button
            variant={selectedOption === "roundup" ? "primary" : "secondary"}
            onClick={() => handleOptionClick("roundup")}
          >
            {optionLabel("roundup", `Round up my order (+£${roundUpAmount.toFixed(2)})`)}
          </s-button>

          <s-button
            variant={selectedOption === "percent" ? "primary" : "secondary"}
            onClick={() => handleOptionClick("percent")}
          >
            {optionLabel("percent", `Donate 10% of my order (+£${percentAmount.toFixed(2)})`)}
          </s-button>

          {showPostageOption && (
            <s-button
              variant={selectedOption === "postage" ? "primary" : "secondary"}
              onClick={() => handleOptionClick("postage")}
            >
              {optionLabel("postage", "Cover our postage & packing costs (+£5.00)")}
            </s-button>
          )}

          <s-button
            variant={selectedOption === "custom" ? "primary" : "secondary"}
            onClick={() => handleOptionClick("custom")}
          >
            {optionLabel("custom", "Choose my own amount")}
          </s-button>
        </s-stack>

        {/* Custom section */}
        {selectedOption === "custom" && (
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="base">
              <s-button
                variant={customMode === "preset" ? "primary" : "secondary"}
                onClick={() => { setCustomMode("preset"); setCustomConfirmed(false); }}
              >
                {customMode === "preset" ? "✓ Pick an amount" : "Pick an amount"}
              </s-button>
              <s-button
                variant={customMode === "freetext" ? "primary" : "secondary"}
                onClick={() => { setCustomMode("freetext"); setCustomConfirmed(false); }}
              >
                {customMode === "freetext" ? "✓ Enter my own" : "Enter my own"}
              </s-button>
            </s-stack>

            {customMode === "preset" && (
              <s-stack direction="inline" gap="base" wrap="wrap">
                {CUSTOM_VARIANTS.map(v => (
                  <s-button
                    key={v.gid}
                    variant={customVariantGid === v.gid && customConfirmed ? "primary" : "secondary"}
                    onClick={() => { setCustomVariantGid(v.gid); setCustomConfirmed(true); }}
                  >
                    {customVariantGid === v.gid && customConfirmed ? `✓ ${v.label}` : v.label}
                  </s-button>
                ))}
              </s-stack>
            )}

            {customMode === "freetext" && (
              <s-stack direction="block" gap="tight">
                <s-text-field
                  label="Donation amount (£)"
                  value={customFreeText}
                  onInput={(e) => { setCustomFreeText(e.target.value); setCustomConfirmed(true); }}
                />
                {customFreeText && !freeTextValid && (
                  <s-text tone="critical">Please enter a valid amount of at least £0.01</s-text>
                )}
              </s-stack>
            )}
          </s-stack>
        )}

        {/* Error */}
        {error && (
          <s-banner tone="critical">
            <s-text>{error}</s-text>
          </s-banner>
        )}

        {/* Applied state */}
        {isApplied && existingLine ? (
          <s-stack direction="block" gap="base">
            <s-banner tone="success">
              <s-text>
                {`Thank you! A donation of £${parseFloat(existingLine.cost?.totalAmount?.amount || 0).toFixed(2)} has been added to your order.`}
              </s-text>
            </s-banner>
            <s-stack direction="inline" gap="base">
              <s-button variant="secondary" onClick={() => { setIsApplied(false); setCustomConfirmed(false); }}>
                Change amount
              </s-button>
              <s-button variant="plain" onClick={handleRemove} disabled={isLoading}>
                Remove donation
              </s-button>
            </s-stack>
          </s-stack>
        ) : (
          showAddButton() && (
            <s-button
              variant="primary"
              onClick={handleApply}
              disabled={isAddDisabled()}
            >
              {isLoading ? "Adding..." : donationLabel ? `Add ${donationLabel} donation` : "Add donation"}
            </s-button>
          )
        )}

      </s-stack>
    </s-box>
  );
}