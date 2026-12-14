export type Language = 'en' | 'hi' | 'mr';

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  hi: 'हिंदी',
  mr: 'मराठी',
};

export interface Translations {
  tagline: string;
  patientView: string;
  caretakerPortal: string;
  dark: string;
  light: string;
  welcomeBack: string;
  dailyAdherence: string;
  dosesCompleted: string;
  missedDoseBtn: string;
  caretakerNotified: string;
  yourMedicationsToday: string;
  readAllRemaining: string;
  all: string;
  morning: string;
  afternoon: string;
  bedtime: string;
  audioReadout: string;
  markAsTaken: string;
  takenAt: string;
  missed: string;
  reportMissedTitle: string;
  whichMedMissed: string;
  notSureGeneral: string;
  optionalNote: string;
  cancel: string;
  sendAlert: string;
  voiceTitle: string;
  voiceSubtitle: string;
  startVoice: string;
  stopListening: string;
  readAloud: string;
  stopAudio: string;
  quickCommands: string;
  send: string;
  voicePlaceholder: string;
  ctHeading: string;
  patientDetails: string;
  resetDemo: string;
  addPrescription: string;
  todaysAdherence: string;
  activeAlerts: string;
  activePrescriptions: string;
  instantAlerts: string;
  acknowledge: string;
  acknowledged: string;
  managePrescriptions: string;
  clearAll: string;
  liveAdherenceLogs: string;
  dosesTaken: string;
  missedDosesToday: string;
  syncedWithPatient: string;
  noAlerts: string;
  unread: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    tagline: 'Clinical Adherence & Care',
    patientView: 'Patient View',
    caretakerPortal: 'Caretaker Portal',
    dark: 'Dark',
    light: 'Light',
    welcomeBack: 'Welcome back',
    dailyAdherence: 'Daily Adherence',
    dosesCompleted: 'doses completed',
    missedDoseBtn: 'I Missed a Dose',
    caretakerNotified: 'Caretaker Notified!',
    yourMedicationsToday: 'Your Medications Today',
    readAllRemaining: 'Read All Remaining',
    all: 'All',
    morning: 'Morning',
    afternoon: 'Afternoon',
    bedtime: 'Bedtime',
    audioReadout: 'Audio Readout',
    markAsTaken: 'Mark as Taken',
    takenAt: 'Taken at',
    missed: 'Missed',
    reportMissedTitle: 'Report a Missed Dose',
    whichMedMissed: 'Which medication did you miss?',
    notSureGeneral: 'Not sure / General alert',
    optionalNote: 'Optional note (e.g., “Felt dizzy” or “Ran out of pills”):',
    cancel: 'Cancel',
    sendAlert: 'Send Alert to Caretaker',
    voiceTitle: 'MedAlert Voice Assistant',
    voiceSubtitle: 'Hands-free medication confirmation and schedule guidance',
    startVoice: 'Start Voice',
    stopListening: 'Listening… Tap to Stop',
    readAloud: 'Read Aloud',
    stopAudio: 'Stop Audio',
    quickCommands: 'Quick commands:',
    send: 'Send',
    voicePlaceholder: 'Type a command (e.g., "I took my Eliquis" or "What is next?")...',
    ctHeading: 'Remote Adherence & Prescription Management',
    patientDetails: 'Patient Details',
    resetDemo: 'Reset Demo',
    addPrescription: 'Add Prescription',
    todaysAdherence: 'Today’s Adherence',
    activeAlerts: 'Active Alerts',
    activePrescriptions: 'Active Prescriptions',
    instantAlerts: 'Instant Alerts & Notifications',
    acknowledge: 'Acknowledge',
    acknowledged: 'Acknowledged',
    managePrescriptions: 'Manage Prescriptions',
    clearAll: 'Clear All',
    liveAdherenceLogs: 'Live Adherence Logs',
    dosesTaken: 'doses taken',
    missedDosesToday: 'missed dose(s) today',
    syncedWithPatient: 'Synced with Patient Dashboard',
    noAlerts: 'No alerts at this time.',
    unread: 'Unread',
  },
  hi: {
    tagline: 'स्वास्थ्य देखभाल और दवा अनुपालन',
    patientView: 'रोगी दृश्य',
    caretakerPortal: 'देखभालकर्ता पोर्टल',
    dark: 'डार्क',
    light: 'लाइट',
    welcomeBack: 'स्वागत है',
    dailyAdherence: 'दैनिक दवा प्रगति',
    dosesCompleted: 'खुराक पूरी हुईं',
    missedDoseBtn: 'मेरी खुराक छूट गई',
    caretakerNotified: 'देखभालकर्ता को सूचित कर दिया गया!',
    yourMedicationsToday: 'आज की आपकी दवाइयाँ',
    readAllRemaining: 'बाकी दवाइयाँ सुनें',
    all: 'सभी',
    morning: 'सुबह',
    afternoon: 'दोपहर',
    bedtime: 'रात',
    audioReadout: 'सुनें',
    markAsTaken: 'दवा ले ली',
    takenAt: 'ली गई',
    missed: 'छूट गई',
    reportMissedTitle: 'छूटी हुई खुराक की सूचना दें',
    whichMedMissed: 'आपकी कौन-सी दवा छूट गई?',
    notSureGeneral: 'पता नहीं / सामान्य अलर्ट',
    optionalNote: 'वैकल्पिक टिप्पणी (जैसे "चक्कर आना" या "दवा खत्म"):',
    cancel: 'रद्द करें',
    sendAlert: 'देखभालकर्ता को अलर्ट भेजें',
    voiceTitle: 'मेडअलर्ट वॉइस असिस्टेंट',
    voiceSubtitle: 'बोलकर दवा की पुष्टि करें या समय-सारणी पूछें',
    startVoice: 'बोलना शुरू करें',
    stopListening: 'सुन रहा है… रोकने के लिए दबाएं',
    readAloud: 'पढ़कर सुनाएं',
    stopAudio: 'आवाज़ रोकें',
    quickCommands: 'त्वरित कमांड:',
    send: 'भेजें',
    voicePlaceholder: 'कमांड लिखें (जैसे "I took my Metformin")...',
    ctHeading: 'रिमोट दवा निगरानी और प्रिस्क्रिप्शन प्रबंधन',
    patientDetails: 'रोगी विवरण',
    resetDemo: 'डेमो रीसेट करें',
    addPrescription: 'नई दवा जोड़ें',
    todaysAdherence: 'आज का अनुपालन',
    activeAlerts: 'सक्रिय अलर्ट',
    activePrescriptions: 'सक्रिय दवाइयाँ',
    instantAlerts: 'तत्काल अलर्ट और सूचनाएँ',
    acknowledge: 'स्वीकार करें',
    acknowledged: 'स्वीकृत',
    managePrescriptions: 'प्रिस्क्रिप्शन प्रबंधन',
    clearAll: 'सब साफ़ करें',
    liveAdherenceLogs: 'लाइव दवा लॉग',
    dosesTaken: 'खुराक ली गईं',
    missedDosesToday: 'आज छूटी खुराक',
    syncedWithPatient: 'रोगी डैशबोर्ड से सिंक',
    noAlerts: 'इस समय कोई अलर्ट नहीं है।',
    unread: 'अपठित',
  },
  mr: {
    tagline: 'आरोग्य काळजी आणि औषध वेळापत्रक',
    patientView: 'रुग्ण विभाग',
    caretakerPortal: 'काळजीवाहू पोर्टल',
    dark: 'डार्क',
    light: 'लाइट',
    welcomeBack: 'स्वागत आहे',
    dailyAdherence: 'दैनिक औषध प्रगती',
    dosesCompleted: 'डोस पूर्ण झाले',
    missedDoseBtn: 'माझा डोस चुकला',
    caretakerNotified: 'काळजीवाहू व्यक्तीला कळवले आहे!',
    yourMedicationsToday: 'आजची तुमची औषधे',
    readAllRemaining: 'उरलेली औषधे ऐका',
    all: 'सर्व',
    morning: 'सकाळ',
    afternoon: 'दुपार',
    bedtime: 'रात्री',
    audioReadout: 'ऐका',
    markAsTaken: 'औषध घेतले',
    takenAt: 'घेतले',
    missed: 'चुकले',
    reportMissedTitle: 'चुकलेल्या डोसची माहिती द्या',
    whichMedMissed: 'तुमचे कोणते औषध चुकले?',
    notSureGeneral: 'माहित नाही / सामान्य सूचना',
    optionalNote: 'ऐच्छिक टीप (उदा. "चक्कर येणे" किंवा "गोळ्या संपल्या"):',
    cancel: 'रद्द करा',
    sendAlert: 'काळजीवाहूला सूचना पाठवा',
    voiceTitle: 'मेडअलर्ट व्हॉइस असिस्टंट',
    voiceSubtitle: 'बोलून औषधाची खात्री करा किंवा वेळापत्रक विचारा',
    startVoice: 'बोलायला सुरुवात करा',
    stopListening: 'ऐकत आहे… थांबवण्यासाठी दाबा',
    readAloud: 'वाचून दाखवा',
    stopAudio: 'आवाज थांबवा',
    quickCommands: 'जलद कमांड्स:',
    send: 'पाठवा',
    voicePlaceholder: 'कमांड टाइप करा (उदा. "I took my Metformin")...',
    ctHeading: 'दूरस्थ औषध देखरेख आणि प्रिस्क्रिप्शन व्यवस्थापन',
    patientDetails: 'रुग्णाचा तपशील',
    resetDemo: 'डेमो रीसेट करा',
    addPrescription: 'नवीन औषध जोडा',
    todaysAdherence: 'आजचे पालन',
    activeAlerts: 'सक्रिय सूचना',
    activePrescriptions: 'सक्रिय औषधे',
    instantAlerts: 'त्वरित अलर्ट आणि सूचना',
    acknowledge: 'मान्य करा',
    acknowledged: 'मान्य केले',
    managePrescriptions: 'प्रिस्क्रिप्शन व्यवस्थापन',
    clearAll: 'सर्व साफ करा',
    liveAdherenceLogs: 'थेट औषध नोंदी',
    dosesTaken: 'डोस घेतले',
    missedDosesToday: 'आज चुकलेले डोस',
    syncedWithPatient: 'रुग्ण डॅशबोर्डशी सिंक केलेले',
    noAlerts: 'सध्या कोणतीही सूचना नाही.',
    unread: 'न वाचलेले',
  },
};
