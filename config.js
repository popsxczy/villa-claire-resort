/**
 * VILLA CLAIRE PRIVATE RESORT - CENTRALIZED CONFIGURATION
 * Currently configured for live testing with owner's mobile number & personal Facebook Messenger.
 * Switch messengerPageUsername to "villaClareResort000" when ready for public launch!
 */

const RESORT_CONFIG = {
  resortName: "Villa Claire Private Resort",
  location: "San Pedro, Laguna",
  tagline: "Your Private Tropical Escape in San Pedro, Laguna",

  // Google Apps Script Web App URL (Leave blank "" for immediate Demo Mode via localStorage)
  googleScriptUrl: "https://script.google.com/macros/s/AKfycbzZcXiAOZfxHRRYcQ0F578ZnWYVJxZKgxGhB7wENXXLUDJF3bDRyXrztglY7PIWHbfMXA/exec",

  // Testing Mode: Owner's personal Facebook Messenger & mobile number
  // For public launch, change messengerPageUsername to "villaClareResort000"
  messengerPageUsername: "popsxczy",
  facebookPageUrl: "https://www.facebook.com/popsxczy/",
  officialResortPageUrl: "https://www.facebook.com/villaClareResort000",
  contactPhone: "09777358085",

  // Downpayment Settings (0.50 = 50%)
  downpaymentPercentage: 0.5,

  // Shift Schedules & Rates (PHP)
  shifts: {
    day: {
      id: "day",
      name: "Day Shift",
      time: "8:00 AM – 3:00 PM",
      duration: "7 Hours",
      rate: 6000,
      badge: "Sun & Swim"
    },
    night: {
      id: "night",
      name: "Night Shift",
      time: "6:00 PM – 6:00 AM",
      duration: "12 Hours",
      rate: 8000,
      badge: "Night Lights & Karaoke"
    },
    overnight22: {
      id: "overnight22",
      name: "22-Hour Overnight Stay",
      time: "8:00 AM – 6:00 AM",
      duration: "22 Hours (Next Day)",
      rate: 13000,
      badge: "Best Value • Full Exclusivity"
    }
  },

  // Payment Channels & Demo Account Details
  paymentChannels: {
    gcash: {
      id: "gcash",
      name: "GCash",
      accountName: "Villa Claire Resort / Owner",
      accountNumber: "0977 735 8085",
      color: "#007DFE",
      bgLight: "#E6F2FF",
      deepLinkLabel: "Open GCash App",
      instructions: "Scan the QR code or send via Express Send to the GCash mobile number below."
    },
    maya: {
      id: "maya",
      name: "Maya",
      accountName: "Villa Claire Private Resort",
      accountNumber: "0977 735 8085",
      color: "#00B14F",
      bgLight: "#E6F8EE",
      deepLinkLabel: "Open Maya App",
      instructions: "Scan the Maya QR or transfer via Maya Wallet using the registered number."
    },
    bdo: {
      id: "bdo",
      name: "BDO Unibank",
      accountName: "Villa Claire Resort Management",
      accountNumber: "0045-8901-2345",
      color: "#0033A0",
      bgLight: "#E8EEF8",
      deepLinkLabel: "Open BDO Online App",
      instructions: "Transfer via InstaPay or BDO Send Money to the Savings Account below."
    },
    maribank: {
      id: "maribank",
      name: "MariBank",
      accountName: "Villa Claire Private Resort",
      accountNumber: "1098-7654-3210",
      color: "#FF5722",
      bgLight: "#FFF0EB",
      deepLinkLabel: "Open MariBank App",
      instructions: "Transfer via InstaPay/PESONet to our MariBank business account."
    }
  }
};
