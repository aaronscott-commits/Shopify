import '@shopify/ui-extensions/preact';
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const [hasDonation, setHasDonation] = useState(false);
  const [donationTotal, setDonationTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Settings state
  const [heading, setHeading] = useState("Gift Aid");
  const [subheading, setSubheading] = useState("Boost your donation by 25p for every £1 you donate.");
  const [intro, setIntro] = useState("In order to Gift Aid your donations, you must select YES below confirming all the below applies:");
  const [yesDeclaration, setYesDeclaration] = useState("I want to Gift Aid all donations I make in the future or have made in the past 4 years to The Leprosy Mission until I notify you otherwise. I am a UK taxpayer and understand that if I pay less Income Tax and/or Capital Gains Tax than the amount of Gift Aid claimed on all my donations in that tax year, it is my responsibility to pay any difference. I confirm my contact details provided are a residential address and not a company address. Please notify The Leprosy Mission if you want to cancel this declaration, change your name or home address, no longer pay sufficient tax on your income and/or capital gains.");
  const [noDeclaration, setNoDeclaration] = useState("Please notify the charity if you: want to cancel this declaration; change your name or home address; no longer pay sufficient tax on your income and/or capital gains.");
  const [successMessage, setSuccessMessage] = useState("Thank you! Gift Aid applied.");

  async function checkLines(lines) {
    if (!lines || lines.length === 0) {
      setHasDonation(false);
      setDonationTotal(0);
      return;
    }

    let total = 0;
    let found = false;

    for (const line of lines) {
      const productId = line.merchandise?.product?.id;
      if (!productId) continue;

      try {
        const result = await shopify.query(`{
          product(id: "${productId}") {
            tags
          }
        }`);
        const tags = result?.data?.product?.tags || [];
        if (tags.includes("donation-product")) {
          found = true;
          total += parseFloat(line.cost?.totalAmount?.amount || 0);
        }
      } catch (e) {
        console.error("Error fetching product tags", e);
      }
    }

    setHasDonation(found);
    setDonationTotal(parseFloat(total.toFixed(2)));
  }

  useEffect(() => {
    checkLines(shopify.lines.value);

    const unsubLines = shopify.lines.subscribe((lines) => {
      checkLines(lines);
    });

    // Check existing Gift Aid attribute
    const existingAttrs = shopify.attributes.value;
    const existing = existingAttrs?.find(a => a.key === "Gift Aid");
    if (existing?.value === "Yes") setSelected("yes");
    if (existing?.value === "No") setSelected("no");

    const unsubAttrs = shopify.attributes.subscribe((attrs) => {
      const attr = attrs?.find(a => a.key === "Gift Aid");
      if (attr?.value === "Yes") setSelected("yes");
      if (attr?.value === "No") setSelected("no");
    });

    // Settings
    const initialSettings = shopify.settings.value;
    if (initialSettings?.heading) setHeading(initialSettings.heading);
    if (initialSettings?.subheading) setSubheading(initialSettings.subheading);
    if (initialSettings?.intro) setIntro(initialSettings.intro);
    if (initialSettings?.yes_declaration) setYesDeclaration(initialSettings.yes_declaration);
    if (initialSettings?.no_declaration) setNoDeclaration(initialSettings.no_declaration);
    if (initialSettings?.success_message) setSuccessMessage(initialSettings.success_message);

    const unsubSettings = shopify.settings.subscribe((settings) => {
      if (settings?.heading) setHeading(settings.heading);
      if (settings?.subheading) setSubheading(settings.subheading);
      if (settings?.intro) setIntro(settings.intro);
      if (settings?.yes_declaration) setYesDeclaration(settings.yes_declaration);
      if (settings?.no_declaration) setNoDeclaration(settings.no_declaration);
      if (settings?.success_message) setSuccessMessage(settings.success_message);
    });

    return () => {
      unsubLines?.();
      unsubAttrs?.();
      unsubSettings?.();
    };
  }, []);

  if (!hasDonation) return null;

  const giftAidAmount = selected === "yes"
    ? (donationTotal * 0.25).toFixed(2)
    : "0.00";
  const totalReceived = selected === "yes"
    ? (donationTotal * 1.25).toFixed(2)
    : donationTotal.toFixed(2);

  async function handleSelect(value) {
    setIsLoading(true);
    try {
      await shopify.applyAttributeChange({
        key: "Gift Aid",
        type: "updateAttribute",
        value: value === "yes" ? "Yes" : "No",
      });
      setSelected(value);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <s-box border="base" border-radius="base" padding="base">
      <s-stack direction="block" gap="base">

        {/* Header */}
        <s-text type="strong" size="large">{heading}</s-text>
        <s-text type="strong">{subheading}</s-text>
        <s-text>{intro}</s-text>

        {/* Yes option */}
        <s-stack direction="block" gap="base">
          <s-button
            variant={selected === "yes" ? "primary" : "secondary"}
            onClick={() => handleSelect("yes")}
            disabled={isLoading}
          >
            {selected === "yes" ? "✓ YES — Gift Aid my donation" : "YES — Gift Aid my donation"}
          </s-button>
          {selected === "yes" && (
            <s-box padding-inline-start="base" padding-inline-end="base">
              <s-text size="small">{yesDeclaration}</s-text>
            </s-box>
          )}
        </s-stack>

        {/* No option */}
        <s-stack direction="block" gap="base">
          <s-button
            variant={selected === "no" ? "primary" : "secondary"}
            onClick={() => handleSelect("no")}
            disabled={isLoading}
          >
            {selected === "no" ? "✓ NO — I am unable to Gift Aid this donation" : "NO — I am unable to Gift Aid this donation"}
          </s-button>
          {selected === "no" && (
            <s-box padding-inline-start="base" padding-inline-end="base">
              <s-text size="small">{noDeclaration}</s-text>
            </s-box>
          )}
        </s-stack>

        {/* Amounts table */}
        <s-stack direction="block" gap="tight">
          <s-stack direction="inline" gap="base">
            <s-text>Your donation amount</s-text>
            <s-text type="strong">{`£${donationTotal.toFixed(2)}`}</s-text>
          </s-stack>
          <s-stack direction="inline" gap="base">
            <s-text>Gift Aid from HMRC</s-text>
            <s-text type="strong">{`£${giftAidAmount}`}</s-text>
          </s-stack>
          <s-stack direction="inline" gap="base">
            <s-text>The Leprosy Mission will receive</s-text>
            <s-text type="strong">{`£${totalReceived}`}</s-text>
          </s-stack>
        </s-stack>

        {/* Success banner */}
        {selected === "yes" && (
          <s-banner tone="success">
            <s-text>
              {`${successMessage} The Leprosy Mission will receive £${totalReceived} from your £${donationTotal.toFixed(2)} donation.`}
            </s-text>
          </s-banner>
        )}

      </s-stack>
    </s-box>
  );
}