/**
 * Portal User Agreement, Legal Disclaimer & Release of Liability.
 *
 * Shown once at sign-up on every portal. Keep this file identical across
 * loan-ai, loan-ai-trial, loan-ai-pricing, broker-dashboard and lending-dashboard.
 * Bump PORTAL_AGREEMENT_VERSION whenever the text changes.
 */
export const PORTAL_AGREEMENT_VERSION = "2026-12-03";

export const PORTAL_AGREEMENT_TITLE =
  "Portal User Agreement, Legal Disclaimer & Release of Liability";

export const PORTAL_AGREEMENT_APPLIES_TO =
  "Applies to All Lenders, Brokers, Loan Officers, Co-Brokers, Borrowers and Other Platform Users";

export type PortalAgreementBlock = {
  text?: string;
  items?: string[];
  ordered?: boolean;
};

export type PortalAgreementSection = {
  title: string;
  blocks: PortalAgreementBlock[];
};
export const PORTAL_AGREEMENT_INTRO: string[] = [
  "By creating an account, registering, accessing or using any portal, platform, software, service or educational resource provided by **Commercial Lending Mastery, ACOM Capital or Loan Automation**, you acknowledge that you have read, understood and agreed to the following terms.",
  'For purposes of this Agreement, Commercial Lending Mastery, ACOM Capital and Loan Automation, together with their respective owners, officers, directors, employees, contractors, affiliates, representatives and agents, are collectively referred to as the **"Companies."**',
];

/** Section blocks: `text` = paragraph, `items` = bullet list, `ordered: true` = numbered list. */
export const PORTAL_AGREEMENT_SECTIONS: PortalAgreementSection[] = [
  {
    title: "1. Independent Parties and Business Relationships",
    blocks: [
      {
        text: "All lenders, borrowers, brokers, loan officers, co-brokers, referral partners and other users accessing the Companies' portals or services are independent parties.",
      },
      {
        text: "The Companies provide educational resources, technology, software, communication tools, business resources and, where applicable, commercial lending-related services. Unless expressly agreed in a separate written agreement, the Companies are not a party to, and do not control, any independent business relationship, loan transaction, financing arrangement, referral agreement, brokerage relationship or other agreement between portal users.",
      },
      {
        text: "Nothing in the use of any portal or service creates a partnership, joint venture, fiduciary relationship, employment relationship, agency relationship or legal representation between the Companies and any portal user.",
      },
    ],
  },
  {
    title: "2. No Responsibility for Disputes Between Users",
    blocks: [
      {
        text: "The Companies shall not be responsible or liable for disputes, claims, losses, damages, disagreements or legal actions arising between or among lenders, borrowers, brokers, loan officers, co-brokers, referral partners or other portal users.",
      },
      { text: "This includes, without limitation:" },
      {
        items: [
          "Loan applications, approvals, denials, funding decisions, loan terms, interest rates, fees or financing conditions.",
          "Broker commissions, referral fees, co-broker compensation, revenue sharing or other payment arrangements.",
          "Disagreements regarding borrower relationships, lender relationships, deal ownership, exclusivity or referral arrangements.",
          "Misrepresentation, negligence, misconduct, fraud, breach of contract or failure to perform by an independent user.",
          "Delays, cancellations, failed closings, funding issues or disputes arising from a loan transaction.",
          "Accuracy, completeness or authenticity of information, financial statements, applications or documents submitted by users.",
          "Communications, promises, representations or agreements made between users, whether verbally, electronically or in writing.",
        ],
      },
      {
        text: "Each user is solely responsible for resolving disputes directly with the other parties involved. The Companies have no obligation to mediate, investigate, arbitrate, enforce or resolve disputes between users.",
      },
    ],
  },
  {
    title: "3. No Guarantee or Endorsement of Transactions",
    blocks: [
      { text: "The Companies do not guarantee:" },
      {
        items: [
          "That a borrower will qualify for or receive financing.",
          "That a lender will approve, fund or close any transaction.",
          "That a broker, loan officer or co-broker will receive compensation or commissions.",
          "That any user will perform their contractual or business obligations.",
          "The accuracy, reliability, financial condition, qualifications or conduct of another portal user.",
        ],
      },
      {
        text: "Any lender matches, introductions, listings, educational information, tools or other resources provided through the platforms are for informational and business facilitation purposes only. Users are responsible for independently evaluating all parties and opportunities before entering into any transaction.",
      },
    ],
  },
  {
    title: "4. Independent Due Diligence and User Responsibilities",
    blocks: [
      {
        text: "Every portal user is responsible for conducting their own due diligence and obtaining independent legal, financial, tax, accounting and other professional advice when appropriate.",
      },
      { text: "Users are solely responsible for:" },
      {
        items: [
          "Verifying the identity, credentials, licensing and qualifications of parties with whom they conduct business.",
          "Reviewing and verifying all loan applications, financial information, supporting documents and representations.",
          "Negotiating and documenting their own agreements, including compensation, referral fees and commission arrangements.",
          "Complying with all applicable federal, state, provincial and local laws, regulations and licensing requirements.",
          "Protecting confidential information and personal information they receive or access.",
          "Obtaining all necessary authorizations and consents before sharing borrower or third-party information.",
        ],
      },
      {
        text: "Users must not rely solely on information, lender matches, documents or communications made available through the Companies' platforms when making business or financing decisions.",
      },
    ],
  },
  {
    title: "5. Limitation of Liability",
    blocks: [
      {
        text: "To the maximum extent permitted by applicable law, the Companies shall not be liable for indirect, incidental, consequential, special, exemplary or punitive damages, or for lost profits, lost commissions, lost business opportunities, failed transactions or losses arising from disputes or dealings between independent portal users.",
      },
      {
        text: "To the maximum extent permitted by applicable law, the Companies disclaim responsibility for the independent acts, omissions, representations, agreements and conduct of portal users and third parties.",
      },
      {
        text: "Nothing in this Agreement excludes or limits liability to the extent such liability cannot legally be excluded or limited under applicable law, including liability arising from a Company's own fraud, willful misconduct, gross negligence or other non-waivable legal obligations.",
      },
    ],
  },
  {
    title: "6. Indemnification",
    blocks: [
      {
        text: "To the maximum extent permitted by applicable law, you agree to indemnify, defend and hold harmless the Companies and their respective owners, officers, directors, employees, contractors, affiliates and representatives from third-party claims, demands, liabilities, damages, losses, costs and reasonable legal fees arising out of or relating to:",
      },
      {
        items: [
          "Your use or misuse of the portals, platforms or services.",
          "Your business dealings, transactions or agreements with other users.",
          "Your breach of this Agreement or any applicable law or regulation.",
          "Information, documents or representations you submit, upload or share.",
          "Your infringement of another person's rights or misuse of confidential or personal information.",
        ],
      },
      {
        text: "This obligation does not apply to the extent a claim results from conduct for which the Companies cannot legally require indemnification.",
      },
    ],
  },
  {
    title: "7. Separate Agreements Between Users",
    blocks: [
      {
        text: "Any loan agreement, broker agreement, co-broker agreement, referral agreement, commission agreement, fee agreement, confidentiality agreement or other business arrangement must be independently negotiated and documented by the parties involved.",
      },
      {
        text: "The Companies are not responsible for drafting, reviewing, enforcing or guaranteeing the performance of such agreements unless expressly agreed in a separate written engagement.",
      },
    ],
  },
  {
    title: "8. No Professional Advice",
    blocks: [
      {
        text: "Unless expressly agreed in a separate written engagement, information, educational materials, software features, lender information and other resources provided by the Companies do not constitute legal, tax, accounting, investment, underwriting or financial advice.",
      },
      {
        text: "Users should consult appropriately qualified professionals before making decisions or entering into transactions.",
      },
    ],
  },
  {
    title: "9. Acceptance and Electronic Consent",
    blocks: [
      {
        text: 'By checking the acceptance box and clicking **"I Agree & Continue,"** you acknowledge and agree that:',
      },
      {
        ordered: true,
        items: [
          "You have read and understood this Portal User Agreement, Legal Disclaimer and Release of Liability.",
          "You understand that the Companies are not responsible for disputes or independent business arrangements between portal users, subject to applicable law and the limitations stated in this Agreement.",
          "You accept responsibility for your own business decisions, communications, agreements and transactions.",
          "You agree to conduct your business dealings independently and to resolve disputes directly with the parties involved.",
          "Your electronic acceptance constitutes your acknowledgment and agreement to these terms to the extent permitted by applicable law.",
        ],
      },
      {
        text: "This acceptance applies to your account and your use of all applicable portals and services operated by the Companies, including lender, broker, loan officer, co-broker and borrower portals.",
      },
    ],
  },
  {
    title: "10. General Provisions",
    blocks: [
      {
        text: "If any provision of this Agreement is determined to be invalid or unenforceable, the remaining provisions shall remain effective to the extent permitted by law.",
      },
      {
        text: "This Agreement does not override any separate written agreement signed by the Companies or any mandatory legal rights or obligations under applicable law.",
      },
      {
        text: "The governing law and jurisdiction shall be determined by the applicable terms of service or a separate written agreement, subject to applicable law.",
      },
    ],
  },
];

export const PORTAL_AGREEMENT_CLOSING =
  'BY CLICKING "I AGREE & CONTINUE," YOU ACKNOWLEDGE THAT YOU HAVE READ, UNDERSTOOD AND ACCEPTED THIS AGREEMENT.';

/** Effective date shown to the user = the day they view/accept the agreement. */
export function getPortalAgreementEffectiveDate(): string {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
