import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";

const DISCOUNT_REASONS = [
  { label: "3 for 2 — Beauty", value: "3for2-beauty" },
  { label: "3 for 2 — Cards", value: "3for2-cards" },
  { label: "Goodwill adjustment", value: "goodwill-adjustment" },
];

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const { close, data } = shopify;

  const [selectedReason, setSelectedReason] = useState("");
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const draftOrderId = data?.selected?.[0]?.id;

  useEffect(() => {
    if (!draftOrderId) return;
    (async () => {
      try {
        const res = await fetch("shopify:admin/api/graphql.json", {
          method: "POST",
          body: JSON.stringify({
            query: `query GetDraftOrder($id: ID!) {
              draftOrder(id: $id) {
                id
                totalPrice
                appliedDiscount {
                  value
                  valueType
                  title
                  description
                }
                lineItems(first: 50) {
                  edges {
                    node {
                      id
                      title
                      quantity
                      originalUnitPrice
                      discountedUnitPrice
                      appliedDiscount {
                        value
                        valueType
                      }
                    }
                  }
                }
              }
            }`,
            variables: { id: draftOrderId },
          }),
        });
        const json = await res.json();
        setOrderData(json.data.draftOrder);
      } catch (e) {
        setError("Could not load draft order data.");
      } finally {
        setLoading(false);
      }
    })();
  }, [draftOrderId]);

  const lineItems = orderData?.lineItems?.edges?.map((e) => e.node) ?? [];

  const existingLineDiscount = lineItems.some(
    (li) => li.appliedDiscount && parseFloat(li.appliedDiscount.value) > 0
  );

  const totalLineDiscountValue = lineItems.reduce((sum, li) => {
    if (!li.appliedDiscount) return sum;
    const unitSaving =
      parseFloat(li.originalUnitPrice) - parseFloat(li.discountedUnitPrice);
    return sum + unitSaving * li.quantity;
  }, 0);

  const handleConfirm = async () => {
    if (!selectedReason) return;
    setSaving(true);
    setError(null);

    try {
      const reason = DISCOUNT_REASONS.find((r) => r.value === selectedReason);

      const mutationRes = await fetch("shopify:admin/api/graphql.json", {
        method: "POST",
        body: JSON.stringify({
          query: `mutation UpdateDraftOrder($id: ID!, $input: DraftOrderInput!) {
            draftOrderUpdate(id: $id, input: $input) {
              draftOrder { id }
              userErrors { field message }
            }
          }`,
          variables: {
            id: draftOrderId,
            input: {
              appliedDiscount: existingLineDiscount
                ? {
                    value: totalLineDiscountValue.toFixed(2),
                    valueType: "FIXED_AMOUNT",
                    title: reason.label,
                    description: selectedReason,
                  }
                : null,
              customAttributes: [
                { key: "discount_reason", value: selectedReason },
                { key: "discount_label", value: reason.label },
              ],
            },
          },
        }),
      });

      const mutationJson = await mutationRes.json();
      const userErrors =
        mutationJson.data?.draftOrderUpdate?.userErrors ?? [];

      if (userErrors.length > 0) {
        setError(userErrors.map((e) => e.message).join(", "));
      } else {
        close();
      }
    } catch (e) {
      setError("Failed to update draft order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <s-admin-action>
      <s-stack direction="block" gap="base">

        {loading && <s-text>Loading order data...</s-text>}

        {!loading && existingLineDiscount && (
          <s-banner tone="warning">
            <s-text>
              Line-level discount detected (£{totalLineDiscountValue.toFixed(2)}).
              This will be converted to an order-level discount on confirm.
            </s-text>
          </s-banner>
        )}

        {!loading && (
          <s-stack direction="block" gap="tight">
            <s-text type="strong">Discount reason</s-text>
            <s-stack direction="inline" gap="tight" wrap="wrap">
              {DISCOUNT_REASONS.map((r) => (
                <s-button
                  key={r.value}
                  tone={selectedReason === r.value ? "default" : "monochrome"}
                  variant={selectedReason === r.value ? "primary" : "secondary"}
                  onClick={() => setSelectedReason(r.value)}
                >
                  {r.label}
                </s-button>
              ))}
            </s-stack>
          </s-stack>
        )}

        {error && (
          <s-banner tone="critical">
            <s-text>{error}</s-text>
          </s-banner>
        )}

      </s-stack>

      <s-button
        slot="primary-action"
        disabled={!selectedReason || saving || loading}
        onClick={handleConfirm}
      >
        {saving ? "Applying..." : "Confirm discount"}
      </s-button>

      <s-button slot="secondary-actions" onClick={() => close()}>
        Cancel
      </s-button>
    </s-admin-action>
  );
}