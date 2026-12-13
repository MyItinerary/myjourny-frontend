import type { TermsData } from "./terms.types";

export const hostTermsData: TermsData = {
  title: "Guide Terms",
  lastUpdated: "13 December 2026",
  companyAgreementText:
    'These terms are an agreement between Myjourny and Experiences LLC (RC 9460304), "Myjourny", "we", or "us", and you, the person or business that lists experiences or events on Myjourny, "the guide" or "you". If you list as a business, the person accepting these terms confirms they have authority to bind it.',
  agreementNoticeText:
    "By applying to guide, or by publishing a listing, you accept these terms, our [Terms of Use (Guests)](/legal/terms), our [Privacy Policy](/legal/privacy), and our [Cancellation and Refund Policy](/legal/cancellations). If these conflict, these Guide Terms apply between you and us.",
  shortVersion: {
    title: "The short version",
    disclaimer: "This summary is for convenience. The full terms below are what apply.",
    items: [
      {
        id: "short-1",
        text: "You run the experience. We bring the guests, take the booking, and hold the money safely.",
      },
      {
        id: "short-2",
        text: "You keep **85%**. We take **15%**. Listing is free. Guests pay the payment fee and any tax when they book. The bank transfer fee for your payout comes out of your payout.",
      },
      {
        id: "short-3",
        text: "You are paid **24 hours after the experience ends**. Your first three experiences are paid after 72 hours.",
      },
      {
        id: "short-4",
        text: "You are responsible for running it safely, holding the right permits and insurance, and telling the truth in your listing.",
      },
      {
        id: "short-5",
        text: "If you cancel, guests are refunded in full, and we take that seriously.",
      },
      {
        id: "short-6",
        text: "We never sell ranking or placement.",
      },
    ],
  },
  tableOfContents: [
    { id: "short-version", label: "The short version" },
    { id: "section-1", label: "1. Who can guide" },
    { id: "section-2", label: "2. Our role, and yours" },
    { id: "section-3", label: "3. Your listing" },
    { id: "section-4", label: "4. Your legal and safety duties" },
    { id: "section-5", label: "5. Bookings and running the experience" },
    { id: "section-6", label: "6. Money" },
    { id: "section-7", label: "7. Cancellations" },
    { id: "section-8", label: "8. Reviews" },
    { id: "section-9", label: "9. Data protection" },
    { id: "section-10", label: "10. Content and intellectual property" },
    { id: "section-11", label: "11. Curators" },
    { id: "section-12", label: "12. Responsibility and indemnity" },
    { id: "section-13", label: "13. Suspension and ending" },
    { id: "section-14", label: "14. Disputes and general" },
    { id: "schedule-1", label: "SCHEDULE 1: MINIMUM SAFETY STANDARDS", isPartHeading: true },
    { id: "schedule-1-all", label: "All experiences" },
    { id: "schedule-1-water", label: "Water activities (kayaks, boats, cruises, swimming, beaches)" },
    { id: "schedule-1-food", label: "Food and drink" },
    { id: "schedule-1-fitness", label: "Fitness and wellness" },
    { id: "schedule-1-outdoor", label: "Outdoor and adventure (hikes, cycling, climbing, and similar)" },
    { id: "schedule-1-nightlife", label: "Nightlife and events" },
    { id: "schedule-1-transport", label: "Transport" },
    { id: "schedule-1-children", label: "Children and young people" },
    { id: "schedule-1-photo", label: "Photography and filming" },
    { id: "schedule-2", label: "SCHEDULE 2: INSURANCE BY RISK TIER", isPartHeading: true },
    { id: "schedule-3", label: "SCHEDULE 3: CANCELLATION TIERS FOR EXPERIENCES", isPartHeading: true },
  ],
  sections: [
    {
      id: "section-1",
      number: "1.",
      title: "1. Who can guide",
      items: [
        {
          number: "1.1",
          text: "You must be at least 18 and able to enter a binding agreement in Nigeria.",
        },
        {
          number: "1.2",
          text: "You must verify your identity with a valid government ID and provide a Nigerian bank account **in your own name** (or your business's name) for payouts. We may use a verification partner ( [VERIFICATION PARTNER] ) for this.",
        },
        {
          number: "1.3",
          text: "You do not need a registered business to guide. Registered businesses can provide their CAC details for an extra badge and for corporate bookings.",
        },
        {
          number: "1.4",
          text: "We may approve, decline, or remove any guide or listing at our discretion, and we may ask for more information at any time.",
        },
      ],
    },
    {
      id: "section-2",
      number: "2.",
      title: "2. Our role, and yours",
      items: [
        {
          number: "2.1",
          text: "Myjourny is a marketplace. We provide the platform and act as your agent to take bookings, collect payment, and apply your chosen cancellation policy.",
        },
        {
          number: "2.2",
          boldPrefix: "You are an independent guide.",
          text: "You are not our employee, partner, agent, or joint venturer. You decide how you run your experience, subject to these terms and the law. You are responsible for your own staff, helpers, and subcontractors.",
        },
        {
          number: "2.3",
          boldPrefix: "You are the seller.",
          text: "The contract to provide the experience is between you and the guest. You are responsible for delivering it as described.",
        },
        {
          number: "2.4",
          text: "When a guest pays through Myjourny, they have paid you. We hold the payment through our payment partner and release it under these terms.",
        },
        {
          number: "2.5",
          text: '“Verified” means we have checked who you are and that your payout account is in your name. It does not mean we inspected your equipment, venue, vehicles, or safety practices, and you must not suggest otherwise.',
        },
        {
          number: "2.6",
          text: '“Curated” or “Curator pick” reflects a curator\'s opinion. It is not a safety certification.',
        },
      ],
    },
    {
      id: "section-3",
      number: "3.",
      title: "3. Your listing",
      items: [
        {
          number: "3.1",
          text: "Give accurate, complete, and current information. Your listing must clearly state, where relevant, the fitness level, age policy, accessibility, group size, meeting point, what is included and not included, what to bring, safety notes, and any requirements. Do not exaggerate or leave out anything that would affect a guest's decision or safety.",
        },
        {
          number: "3.2",
          text: 'If you are not sure whether your experience is accessible, choose “Not confirmed”. Do not claim accessibility you cannot provide.',
        },
        {
          number: "3.3",
          text: "Use only photos and text you own or have permission to use. Photos must show the real experience.",
        },
        {
          number: "3.4",
          text: "Keep your availability, price, capacity, and policies up to date. You must honour every confirmed booking at the price shown when it was made.",
        },
        {
          number: "3.5",
          text: "You may not list anything illegal, unsafe, discriminatory, or that we reasonably think would harm guests or our reputation. We may edit formatting, titles, and categories to keep the platform consistent.",
        },
        {
          number: "3.6",
          text: "Choose instant booking or request to book. If you use request to book, you must respond within 24 hours, or before the request expires 48 hours before the start time, whichever is sooner. Repeated non-responses can lower your listing's visibility.",
        },
      ],
    },
    {
      id: "section-4",
      number: "4.",
      title: "4. Your legal and safety duties",
      items: [
        {
          number: "4.1",
          boldPrefix: "Permits and licences.",
          text: "You must hold every permit, licence, registration, and approval that your activity needs. Depending on what you do, this may include:",
          bullets: [
            "boat, waterway, and operator permits for water activities (check with the Lagos State Waterways Authority and national maritime regulators)",
            "food handler certificates, and food premises or event food permits",
            "alcohol licences",
            "event registrations and safety certificates for events above the thresholds set by the Lagos State authorities, and noise permits",
            "music public-performance licences for events with recorded or live music",
            "transport and driving licences if you carry guests",
          ],
        },
        {
          number: "4.2",
          boldPrefix: "Insurance.",
          text: "You must hold the insurance for your risk tier in Schedule 2 and show proof if we ask. Cover must be valid on the date of every experience.",
        },
        {
          number: "4.3",
          boldPrefix: "Safety standards.",
          text: "You must meet the minimum safety standards in Schedule 1 for your category, and any higher standard the law or good practice requires. If you cannot do something safely, do not offer it.",
        },
        {
          number: "4.4",
          boldPrefix: "Briefing and judgment.",
          text: "Give every group a clear safety briefing. Ask guests about conditions that affect their safety. Stop or change an activity if conditions become unsafe, including weather. You have our full support in cancelling for safety, and guests get the choice of a new date or a full refund.",
        },
        {
          number: "4.5",
          boldPrefix: "Fair treatment.",
          text: "You must not discriminate against guests, harass them, or treat them unfairly. You must not take part in, or allow, abuse of any kind.",
        },
        {
          number: "4.6",
          boldPrefix: "Children.",
          text: "You may allow children only if your listing says so and you follow Schedule 1. You must never be alone with an unaccompanied child you are not responsible for.",
        },
        {
          number: "4.7",
          boldPrefix: "Incidents.",
          text: "If anyone is hurt, taken ill, or put at serious risk, you must get help first, then tell us immediately by phone or WhatsApp, and give us a written report within 24 hours. Cooperate with us, insurers, and authorities. Keep records.",
        },
        {
          number: "4.8",
          boldPrefix: "Complaints and laws.",
          text: "Follow all Nigerian laws that apply to you and your activity, including consumer protection, tax, health and safety, and data protection laws.",
        },
      ],
    },
    {
      id: "section-5",
      number: "5.",
      title: "5. Bookings and running the experience",
      items: [
        {
          number: "5.1",
          text: "Show up on time, ready, and as described. If a guest is late, you may release their spot after 15 minutes unless your listing says otherwise.",
        },
        {
          number: "5.2",
          boldPrefix: "Minimum group size.",
          text: "If you set a minimum and it is not met by your stated deadline, the booking is cancelled and guests are refunded in full. You do not pay a penalty for this.",
        },
        {
          number: "5.3",
          boldPrefix: "Contact with guests.",
          text: "We share your contact details with the guest 24 hours before the experience, and the guest's contact details with you. Before that, you can message through Myjourny. Keep booking communication on Myjourny where you can, because we can help if something goes wrong.",
        },
        {
          number: "5.4",
          boldPrefix: "No taking bookings off-platform.",
          text: "You may promote your listing to your own followers. You will receive a link that handles payment for you. You must not ask guests who found you through Myjourny to pay you directly to avoid our commission, and you must not take payments from Myjourny bookings outside the platform. If you do, we may suspend your account and withhold payouts we are entitled to withhold.",
        },
        {
          number: "5.5",
          boldPrefix: "Photos and filming.",
          text: "Get consent before posting photos or videos in which guests can be identified. Respect anyone who says no. Never photograph guests in changing areas or other private spaces.",
        },
        {
          number: "5.6",
          boldPrefix: "Guest data.",
          text: "Use guests' personal information only to run the booking and keep them safe. See clause 9.",
        },
      ],
    },
    {
      id: "section-6",
      number: "6.",
      title: "6. Money",
      items: [
        {
          number: "6.1",
          boldPrefix: "Listing is free.",
          text: "There is no fee to create or keep a listing.",
        },
        {
          number: "6.2",
          boldPrefix: "Our commission is 15%",
          text: "of the booking price, which is the price the guest paid for your experience, including any add-ons, before any tax or payment fee that the guest pays on top.",
        },
        {
          number: "6.3",
          boldPrefix: "Who pays which fees.",
          text: "Guests pay the payment fee and any tax when they book, on top of the booking price. We pay our own costs out of our 15%. The bank transfer fee for sending your payout comes out of your payout, so you receive 85% of the booking price less that fee.",
        },
        {
          number: "6.4",
          boldPrefix: "When you are paid.",
          text: "We release your payout **24 hours after your experience ends**. For your first three experiences, we release payouts after 72 hours while we get to know you. Payouts go to your verified bank account in naira.",
        },
        {
          number: "6.5",
          boldPrefix: "Delays and holds.",
          text: "We may delay or hold a payout, or part of it, if there is a refund, dispute, or chargeback; if we suspect fraud or a breach of these terms; if there was a safety incident; if you have not completed verification or tax details; or if the law requires. We will tell you why and how to fix it, and release money we are not entitled to hold.",
        },
        {
          number: "6.6",
          boldPrefix: "Refunds and chargebacks.",
          text: "If a guest is refunded under the Cancellation and Refund Policy, your payout is reduced accordingly. If a refund or chargeback happens after we paid you, you must repay us, and we may deduct it from future payouts. If you cancel, guests are refunded in full at your expense, and you are not paid for that booking.",
        },
        {
          number: "6.7",
          boldPrefix: "Taxes.",
          text: "You are responsible for your own taxes on your earnings. If you are registered or required to register for VAT, you must charge and pay it on your sales and tell us your VAT number. We may deduct or withhold any tax the law requires us to and will give you records. We may show you payout statements for your tax filings.",
        },
        {
          number: "6.8",
          boldPrefix: "Currency and bank details.",
          text: "We pay in naira. You are responsible for the accuracy of your bank details. We are not liable for payouts sent to details you gave us.",
        },
        {
          number: "6.9",
          boldPrefix: "No paid ranking.",
          text: "We do not sell ranking, placement, or visibility, and you must not pay anyone for it. Visibility depends on how well your experience fits guests' tastes and on guest feedback. Where we run paid promotions in future, we will label them clearly.",
        },
        {
          number: "6.10",
          boldPrefix: "Commission changes.",
          text: "We may change the commission. We will give you at least 30 days' notice, and it will not affect bookings already confirmed.",
        },
      ],
    },
    {
      id: "section-7",
      number: "7.",
      title: "7. Cancellations",
      items: [
        {
          number: "7.1",
          text: "For experiences, you choose one cancellation tier for each listing: **Flexible, Moderate, or Strict**, as described in Schedule 3 and the [Cancellation and Refund Policy](/legal/cancellations). The tier you choose is shown to guests before they pay, and it binds you.",
        },
        {
          number: "7.2",
          text: "For events, the event rules in the [Cancellation and Refund Policy](/legal/cancellations) apply.",
        },
        {
          number: "7.3",
          text: "Whatever tier you choose, guests receive a full refund when:",
          bullets: [
            "you cancel",
            "the experience cannot go ahead safely",
            "you do not deliver the experience, or deliver something materially different from the listing",
            "the minimum group size is not met",
            "a situation outside anyone's control stops the experience (see the [Cancellation and Refund Policy](/legal/cancellations))",
            "the guest cancels within the 24-hour grace period described in the [Cancellation and Refund Policy](/legal/cancellations)",
          ],
        },
        {
          number: "7.4",
          boldPrefix: "Guide cancellations.",
          text: "If you cancel a confirmed booking, except for a genuine safety reason, we may charge a cancellation fee of **15% of the booking value**, reduce your listing's visibility, and suspend your account if cancellations are repeated. We will help guests find alternatives.",
        },
      ],
    },
    {
      id: "section-8",
      number: "8.",
      title: "8. Reviews",
      items: [
        {
          number: "8.1",
          text: "Guests review experiences they took part in. You cannot buy, offer something for, pressure, or edit reviews. You may reply publicly.",
        },
        {
          number: "8.2",
          text: "We may remove reviews that break our guidelines. We will not remove a review only because it is negative.",
        },
      ],
    },
    {
      id: "section-9",
      number: "9.",
      title: "9. Data protection",
      items: [
        {
          number: "9.1",
          text: "We are a data controller for the personal data we collect through Myjourny. When we share a guest's contact and booking details with you, **you become an independent controller of that data** for your own purposes of running the booking.",
        },
        {
          number: "9.2",
          text: "You must follow the Nigeria Data Protection Act and these rules:",
          bullets: [
            "use guest data only to run the booking and keep guests safe",
            "do not send marketing to guests unless they have agreed separately",
            "keep the data secure, and share it only with people who need it to deliver the experience",
            "delete the data when you no longer need it, normally within 30 days after the experience, unless the law requires you to keep it",
            "do not sell guest data",
          ],
        },
        {
          number: "9.3",
          text: "If you suffer a data breach involving Myjourny guests, tell us within 24 hours.",
        },
        {
          number: "9.4",
          text: "We may collect and check your ID, bank, and business details to verify you and prevent fraud. We explain this in our [Privacy Policy](/legal/privacy).",
        },
      ],
    },
    {
      id: "section-10",
      number: "10.",
      title: "10. Content and intellectual property",
      items: [
        {
          number: "10.1",
          text: "You keep ownership of your listing content. You give us a free, worldwide licence to use it, including photos and descriptions, to run Myjourny and to promote you and your listing, in our own channels and with curators, for as long as your listing is live and for a reasonable time after for archival and legal use.",
        },
        {
          number: "10.2",
          text: "You promise you have the rights to what you upload, and that it does not infringe anyone's rights.",
        },
        {
          number: "10.3",
          text: "We own Myjourny's brand, platform, and content. You may not use our name or logo without our written permission, except to say you guide on Myjourny.",
        },
      ],
    },
    {
      id: "section-11",
      number: "11.",
      title: "11. Curators",
      items: [
        {
          text: "Curators are independent people who recommend experiences. We do not control what they say. A curator's recommendation does not make us responsible for your experience. You must not pay curators for recommendations, and you must disclose any relationship if you are asked.",
        },
      ],
    },
    {
      id: "section-12",
      number: "12.",
      title: "12. Responsibility and indemnity",
      items: [
        {
          number: "12.1",
          text: "You are responsible for your experience, your staff, your equipment, your premises, and anything you do or fail to do.",
        },
        {
          number: "12.2",
          boldPrefix: "You will pay for and defend us against",
          text: "claims, losses, and costs (including reasonable legal fees) arising from: your experience, including injury, death, illness, or property damage; your breach of these terms or the law; false or misleading listing content; and your use of guest data. This does not apply to the extent a loss is caused by our own negligence or misconduct.",
        },
        {
          number: "12.3",
          text: "To the extent the law allows, our total liability to you is limited to the commission we received from your bookings in the 12 months before the claim. We are not liable for lost profits, lost opportunities, or indirect loss. Nothing in these terms limits liability that the law does not allow us to limit, including fraud.",
        },
        {
          number: "12.4",
          text: "We are not responsible for guests' actions or for the quality or safety of any experience.",
        },
      ],
    },
    {
      id: "section-13",
      number: "13.",
      title: "13. Suspension and ending",
      items: [
        {
          number: "13.1",
          text: "You can close your listings and account at any time, but you must honour or properly cancel confirmed bookings first.",
        },
        {
          number: "13.2",
          text: "We may suspend or remove listings or your account if you break these terms or the law; if safety, fraud, or guest complaints are a concern; if you do not respond to bookings; if your insurance or permits lapse; or if we must by law. We will explain why, unless the law or safety prevents it.",
        },
        {
          number: "13.3",
          text: "If you are suspended or removed, we will honour or refund bookings already made, protect guests' money, and pay you for experiences you delivered, less amounts you owe us.",
        },
        {
          number: "13.4",
          text: "Clauses that should survive ending, such as clauses on money owed, indemnity, data protection, and disputes, continue to apply.",
        },
      ],
    },
    {
      id: "section-14",
      number: "14.",
      title: "14. Disputes and general",
      items: [
        {
          number: "14.1",
          text: "Please contact us first at **[SUPPORT EMAIL]** . We will try to resolve problems fairly and quickly.",
        },
        {
          number: "14.2",
          text: "These terms are governed by Nigerian law. If we cannot resolve a dispute informally within 30 days, it will be referred to arbitration in Lagos under the Arbitration and Mediation Act 2023, with a single arbitrator. Either of us may go to court for urgent relief.",
        },
        {
          number: "14.3",
          text: "We may update these terms with at least 30 days' notice for significant changes. If you keep guiding after the change, you accept it. You may stop guiding if you do not.",
        },
        {
          number: "14.4",
          text: "If part of these terms is invalid, the rest still applies. A delay in enforcing a right is not a waiver. You may not transfer your rights without our consent. We may transfer ours to another company in a restructuring or sale.",
        },
        {
          number: "14.5",
          text: "These terms and the policies listed at the start are the whole agreement between us on this subject.",
        },
      ],
    },
    {
      id: "schedule-1",
      eyebrow: "SCHEDULE 1",
      title: "Minimum safety standards",
      intro: "These are minimums. Where the law or good practice asks for more, do more.",
      items: [],
    },
    {
      id: "schedule-1-all",
      title: "All experiences",
      items: [],
      bullets: [
        "Give every group a safety briefing at the start.",
        "Carry a stocked first aid kit, and know the nearest clinic or hospital and the emergency numbers.",
        "Count your group at the start, after any break, and at the end.",
        "Ask guests about conditions, injuries, allergies, and disabilities that affect safety.",
        "Never lead an activity while drunk or on drugs.",
        "State the guide-to-guest ratio in your listing and keep to it.",
        "Stop or change the activity if it becomes unsafe.",
        "Report incidents under clause 4.7.",
      ],
    },
    {
      id: "schedule-1-water",
      title: "Water activities (kayaks, boats, cruises, swimming, beaches)",
      items: [],
      bullets: [
        "Everyone on the water wears an approved life jacket at all times.",
        "Ask about swimming ability, and brief non-swimmers or decline to take them.",
        "Boats and vessels must be licensed, inspected, and operated by a qualified person.",
        "Check weather and water conditions before launching. Cancel if unsafe.",
        "Keep a guide-to-guest ratio of no more than 1 to 8 on the water, unless the listing and your risk assessment justify a lower ratio.",
        "Carry a working phone or radio and a clear rescue plan. Open-water groups need a support boat or shore cover.",
        "No alcohol before or during water activities.",
      ],
    },
    {
      id: "schedule-1-food",
      title: "Food and drink",
      items: [],
      bullets: [
        "People who prepare or serve food hold valid food handler certification, where required.",
        "Prepare and store food hygienically, and use safe water and ice.",
        "Ask about allergies, and tell guests which allergens are present.",
        "Serve alcohol only where licensed, only to adults, and never to anyone who is drunk.",
        "If you guide in your home or a private venue, make sure it is safe, clean, and permitted for the number of guests.",
      ],
    },
    {
      id: "schedule-1-fitness",
      title: "Fitness and wellness",
      items: [],
      bullets: [
        "Instructors have the training and experience for what they teach.",
        "Ask guests about injuries and health conditions before starting, and offer easier options.",
        "Do not make medical claims or promise health outcomes.",
        "Massage, spa, and body treatments follow hygiene rules and any required licences.",
      ],
    },
    {
      id: "schedule-1-outdoor",
      title: "Outdoor and adventure (hikes, cycling, climbing, and similar)",
      items: [],
      bullets: [
        "Check the route beforehand. Brief guests on route, hazards, pace, and what to do if separated.",
        "Check all equipment before use. Helmets are required for cycling and climbing.",
        "A guide trained in first aid leads, and another person sweeps at the back of the group.",
        "Plan around heat, darkness, and weather.",
      ],
    },
    {
      id: "schedule-1-nightlife",
      title: "Nightlife and events",
      items: [],
      bullets: [
        "Know your venue's capacity and never exceed it. Keep exits marked and clear.",
        "Provide adequate security, first aid, and crowd control for the size of the event.",
        "Check age at the door. Do not admit under-age guests to 18-and-over events.",
        "Keep sound within legal limits and hold any noise permit required.",
        "Register events and obtain any safety certificate required for your size and location. Lagos has rules for events above certain attendance levels.",
        "Have a written emergency and evacuation plan, and brief your team on it.",
      ],
    },
    {
      id: "schedule-1-transport",
      title: "Transport",
      items: [],
      bullets: [
        "If you drive or arrange transport for guests, drivers hold valid licences and the vehicle is roadworthy and insured.",
        "Everyone wears seatbelts. Do not overload the vehicle.",
        "Arrange pickups through Myjourny messaging where possible, so there is a record.",
      ],
    },
    {
      id: "schedule-1-children",
      title: "Children and young people",
      items: [],
      bullets: [
        "Allow children only where the listing says so, and set the age limit clearly.",
        "Children must be accompanied by a responsible adult unless the listing is a youth programme you are qualified to run.",
        "Never be alone with a child you are not responsible for.",
        "Get a parent's or guardian's consent before photographing a child.",
      ],
    },
    {
      id: "schedule-1-photo",
      title: "Photography and filming",
      items: [],
      bullets: [
        "Get consent before posting identifiable images of guests.",
        "Stop and delete on request.",
        "Never photograph guests in changing or private areas.",
      ],
    },
    {
      id: "schedule-2",
      eyebrow: "SCHEDULE 2",
      title: "Insurance by risk tier",
      items: [
        {
          boldPrefix: "Tier 1, lower risk.",
          text: "Workshops, classes, walks, tastings, indoor wellness, talks, and similar. Public liability insurance is strongly recommended. Required:.",
        },
        {
          boldPrefix: "Tier 2, higher risk.",
          text: "Water activities, boat trips, adventure and outdoor activities, cycling, high-intensity fitness, transport of guests, food service to groups, and small nightlife events. **Public liability insurance is required**, with cover of at least **[₦ AMOUNT]** per incident. Where you carry guests by water or vehicle, passenger liability cover is also required.",
        },
        {
          boldPrefix: "Tier 3, events.",
          text: "All ticketed events. **Public liability insurance is required**, with cover of at least **[₦ AMOUNT]** per event, set higher for events over **100** attendees. Event cancellation cover is recommended.",
        },
        {
          text: "You must send us a valid certificate for Tiers 2 and 3 before your listing goes live, and again whenever it renews. We may ask for proof at any time. If your cover lapses, we may pause your listing.",
        },
      ],
    },
    {
      id: "schedule-3",
      eyebrow: "SCHEDULE 3",
      title: "Cancellation tiers for experiences",
      intro: "You choose one. Guests see it, with exact dates, before they pay. All times are in West Africa Time (WAT).",
      items: [
        {
          text: "The default is **Flexible**. Our guests are trying out experiences run by people they have not met, and flexible policies help them say yes.",
        },
        {
          text: "For the full rules, including the cases where guests always receive a full refund, see the [Cancellation and Refund Policy](/legal/cancellations).",
        },
      ],
    },
  ],
};
