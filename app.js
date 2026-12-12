import {
  addVocabularyEntry,
  ensurePreferencesLoaded,
  ensureVocabularyLoaded,
  refreshVocabularySync,
  getVocabularySyncError,
  isVocabularySyncInitialized,
  findDuplicateVocabularyEntry,
  findVocabularyEntry,
  filterVocabularyByTopic,
  getUniqueSubTopics,
  getUniqueTopics,
  loadSubTopics,
  loadTopics,
  loadVocabulary,
  migrateLocalStorageToFirestore,
  getCrossOriginMigrationSnapshot,
  migrateSnapshotToFirestore,
  removeVocabularyEntry,
  saveSubTopics,
  saveTopics,
  renameTopic,
  renameSubTopic,
  deleteTopic,
  deleteSubTopic,
  updateVocabularyEntry,
  updateVocabularyEntryByWord,
  DEFAULT_TOPIC,
  DEFAULT_SUBTOPIC,
  DEFAULT_TYPE,
  normalizeWordKey,
} from './storage.js?v=20261212-9';
import { getCurrentLanguage, getLanguageLabel, getLanguageOptions, setCurrentLanguage } from './language-manager.js';
import { buildMeaningMap, getCurrentMeaningLanguage, getDisplayConfig, getMeaningDisplayValue, getMeaningLanguageOptions, getMeaningValue, setCurrentMeaningLanguage } from './language-config.js';
import { fetchWordIpa, fetchWordSupportData, enrichSupportEntriesWithMeanings } from './dictionary.js';
import {
  buildLearnQueue,
  formatLearnLabel,
  getSpellingSequence,
  isLearnAnswerCorrect,
  normalizeLearnReadingMode,
  toggleWordVisibility,
} from './learn.js';
import { buildQuizChoices, buildTestQueue, filterWordSuggestions } from './test.js';
import { playAudioFeedback } from './sound.js';
import { loadSoundEnabled, saveSoundEnabled } from './storage.js?v=20261212-9';
import { createAutoNextController } from './auto-next.js';
import {
  getSpeechRecognitionConstructor,
  getSpeechRecognitionErrorMessage,
  getSpeechRecognitionUnsupportedMessage,
  isSpeechRecognitionSupported,
  requestMicrophoneAccess,
} from './speech-recognition.js';
import { createSpeechUtterance, getSpeechLanguageCode } from './speech.js';
import { createSpeechStateMachine, SPEECH_STATES } from './speech-state.js';
import { createSpeakingTestFlowState } from './speaking-test-flow.js';
import {
  getDictationInstruction,
  getDictationPromptLabel,
  getDictationPromptText,
  getSpeakingInstruction,
  getSpeakingPromptLabel,
  getSpeakingPromptText,
  normalizeDictationMode,
  normalizeSpeakingMode,
} from './speaking-mode.js';
import {
  initPronunciationUI,
  onRecordingStart,
  onRecordingStop,
  onSpeakingEnd,
  onSpeakingStart,
  resetForDictationMode,
  resetPronunciationForQuestion,
  showPronunciationGuide,
  showPronunciationResult,
} from './pronunciation-integration.js';
import {
  runStep,
  generateAll,
  mapResultsToUIState,
  aggregateFromMeaningsAnalysis,
} from './ai-expansion.js';

const ADD_TOPIC_VALUE = '__add_topic__';
const ADD_SUBTOPIC_VALUE = '__add_subtopic__';
const SUBTOPIC_NOT_SELECTED_VALUE = '__not_selected__';
const ALL_FILTER_VALUE = '';

const pageButtons = document.querySelectorAll('.menu-button');
const pages = document.querySelectorAll('.page');
const addForm = document.getElementById('add-form');
const inputTopic = document.getElementById('input-topic');
const inputSubtopic = document.getElementById('input-subtopic');
const inputType = document.getElementById('input-type');
const inputWord = document.getElementById('input-word');
const inputMeaning = document.getElementById('input-meaning');
const inputEnglishDefinition = document.getElementById('input-english-definition');
const inputPos = document.getElementById('input-pos');
const inputIpa = document.getElementById('input-ipa');
const inputSynonyms = document.getElementById('input-synonyms');
const inputAntonyms = document.getElementById('input-antonyms');
const inputWordFamily = document.getElementById('input-word-family');
const inputFixedPhrases = document.getElementById('input-fixed-phrases');
const inputExample = document.getElementById('input-example');
const aiExpansionEditor = document.getElementById('ai-expansion-editor');
const generateSupportDataButton = document.getElementById('generate-support-data');
const quickAiGenerateButton = document.getElementById('quick-ai-generate');
const addFeedback = document.getElementById('add-feedback');
const addSubmitButton = document.getElementById('add-submit');
const addCancelButton = document.getElementById('add-cancel');
const wordSuggestions = document.getElementById('word-suggestions');
const duplicateStatus = document.getElementById('duplicate-status');
const duplicateCard = document.getElementById('duplicate-card');
const sortBySelect = document.getElementById('sort-by');
const filterTypeSelect = document.getElementById('filter-type');
const wordSearchInput = document.getElementById('word-search');
const wordList = document.getElementById('word-list');
const learnTopicFilter = document.getElementById('learn-topic-filter');
const learnSubtopicFilter = document.getElementById('learn-subtopic-filter');
const learnSelection = document.getElementById('learn-selection');
const learnCount = document.getElementById('learn-count');
const learnReadingMode = document.getElementById('learn-reading-mode');
const learnStart = document.getElementById('learn-start');
const learnFeedback = document.getElementById('learn-feedback');
const learnSession = document.getElementById('learn-session');
const displayWord = document.getElementById('display-word');
const displayMeaning = document.getElementById('display-meaning');
const displayExample = document.getElementById('display-example');
const learnAnswer = document.getElementById('learn-answer');
const learnCheck = document.getElementById('learn-check');
const learnToggle = document.getElementById('learn-toggle');
const learnReplay = document.getElementById('learn-replay');
const learnKnown = document.getElementById('learn-known');
const learnMessage = document.getElementById('learn-message');
const learnProgress = document.getElementById('learn-progress');
const sessionCounter = document.getElementById('session-counter');
const testTopicFilter = document.getElementById('test-topic-filter');
const testSubtopicFilter = document.getElementById('test-subtopic-filter');
const testStart = document.getElementById('test-start');
const testFeedback = document.getElementById('test-feedback');
const testSession = document.getElementById('test-session');
const testSessionHeader = testSession.querySelector('.session-header');
const testCard = testSession.querySelector('.test-card');
const testSetupCard = document.querySelector('#page-test > .page-card');
const testMeaning = document.getElementById('test-meaning');
const testExample = document.getElementById('test-example');
const testAnswer = document.getElementById('test-answer');
const testSubmit = document.getElementById('test-submit');
const testNext = document.getElementById('test-next');
const testMessage = document.getElementById('test-message');
const testProgress = document.getElementById('test-progress');
const testCounter = document.getElementById('test-counter');
const testProgressDetail = document.getElementById('test-progress-detail');
const testSummary = document.getElementById('test-summary');
const summaryScore = document.getElementById('summary-score');
const summaryBreakdown = document.getElementById('summary-breakdown');
const testRestart = document.getElementById('test-restart');
const testModeGame = document.getElementById('test-mode-game');
const testModeTypingArcade = document.getElementById('test-mode-typing-arcade');
const testModeSpeaking = document.getElementById('test-mode-speaking');
const testModeDictation = document.getElementById('test-mode-dictation');
const testModeHint = document.getElementById('test-mode-hint');
const testModeLabel = document.getElementById('test-mode-label');
const testStageLabel = document.getElementById('test-stage-label');
const testInputLabel = document.getElementById('test-input-label');
const testListen = document.getElementById('test-listen');
const testRecord = document.getElementById('test-record');
const testRetry = document.getElementById('test-retry');
const testSkip = document.getElementById('test-skip');
const speakingModeWrapper = document.getElementById('speaking-mode-wrapper');
const speakingModeSelect = document.getElementById('speaking-mode-select');
const dictationModeWrapper = document.getElementById('dictation-mode-wrapper');
const dictationModeSelect = document.getElementById('dictation-mode-select');
const testGameHud = document.getElementById('test-game-hud');
const testAnswerWrapper = document.getElementById('test-answer-wrapper');
const testGameHearts = document.getElementById('test-game-hearts');
const testGameStreak = document.getElementById('test-game-streak');
const testGameXp = document.getElementById('test-game-xp');
const testGameTime = document.getElementById('test-game-time');
const testGameChoices = document.getElementById('test-game-choices');
const testPromptLabel = document.getElementById('test-prompt-label');
const gameFormatPicker = document.getElementById('game-format-picker');
const gameFormatChoice = document.getElementById('game-format-choice');
const gameFormatTyping = document.getElementById('game-format-typing');
const gameFormatArcade = document.getElementById('game-format-arcade');
const typingArcadeSettings = document.getElementById('typing-arcade-settings');
const typingArcadeStartCountSelect = document.getElementById('typing-arcade-start-count');
const typingArcadeAutoIncreaseCheckbox = document.getElementById('typing-arcade-auto-increase');
const typingArcade = document.getElementById('typing-arcade');
const typingArcadePlayfield = document.getElementById('typing-arcade-playfield');
const typingArcadeTargetLayer = document.getElementById('typing-arcade-target-layer');
const typingArcadeInput = document.getElementById('typing-arcade-input');
const typingArcadePauseButton = document.getElementById('typing-arcade-pause');
const typingArcadePauseOverlay = document.getElementById('typing-arcade-pause-overlay');
const typingArcadeMeaning = document.getElementById('typing-arcade-meaning');
const typingArcadeFingerHint = document.getElementById('typing-arcade-finger-hint');
const typingArcadeKeyboard = document.getElementById('typing-arcade-keyboard');
const typingArcadeMessage = document.getElementById('typing-arcade-message');
const typingArcadeLaser = document.getElementById('typing-arcade-laser');
const typingArcadeScore = document.getElementById('typing-arcade-score');
const typingArcadeLives = document.getElementById('typing-arcade-lives');
const typingArcadeStreak = document.getElementById('typing-arcade-streak');
const typingArcadeTime = document.getElementById('typing-arcade-time');
const typingArcadeSpeed = document.getElementById('typing-arcade-speed');
const typingArcadeLevel = document.getElementById('typing-arcade-level');
const typingArcadeProgressFill = document.getElementById('typing-arcade-progress-fill');
const soundToggle = document.getElementById('sound-toggle');
const languageSelect = document.getElementById('language-select');
const languageLabel = document.getElementById('language-label');
const meaningLanguageSelect = document.getElementById('meaning-language-select');
const syncStatus = document.getElementById('sync-status');
const syncVocabularyButton = document.getElementById('sync-vocabulary');
const statWordCount = document.getElementById('stat-word-count');
const statPhraseCount = document.getElementById('stat-phrase-count');
const statExampleCount = document.getElementById('stat-example-count');
const statTopicCount = document.getElementById('stat-topic-count');
const statLearnedCount = document.getElementById('stat-learned-count');

// ===== SOUND SETTINGS =====
const SOUND_ENABLED_KEY = 'soundEnabled';
const SOUND_ENABLED_DEFAULT = true;
const SOUND_VOLUME = 0.6;
const CORRECT_SOUND_PATH = 'sounds/correct.mp3';
const WRONG_SOUND_PATH = 'sounds/wrong.mp3';
const AUTO_NEXT_DELAY_SECONDS = 3;
const AUTO_NEXT_DELAY = 3000;

const correctAudio = new Audio(CORRECT_SOUND_PATH);
const wrongAudio = new Audio(WRONG_SOUND_PATH);

let soundEnabled = SOUND_ENABLED_DEFAULT;

let vocabulary = [];
let vocabularySyncComplete = false;
let syncStatusWatchdog = null;
let learnQueue = [];
let currentLearnIndex = 0;
let isHiddenWord = false;
let selectedLearnReadingMode = 'normal';
let learnSpellingTimer = null;
let learnSpellingStepTimer = null;
let learnSpellingRunId = 0;
let testQueue = [];
let currentTestIndex = 0;
let testScore = 0;
let testWrong = 0;
let dictationWrongAttempts = 0;
let selectedTestMode = '';
let gameInputMode = 'choice';
let typingArcadeFrame = null;
let typingArcadeTransitionTimer = null;
let typingArcadeRoundActive = false;
let typingArcadePaused = false;
let typingArcadePausedAt = 0;
let typingArcadeSpeedMultiplier = 1;
let typingArcadeAutoIncrease = true;
let typingArcadeStartTargetCount = 2;
let typingArcadeCurrentWaveTargetCount = 2;
let typingArcadeWaveNumber = 0;
let typingArcadeQueueIndex = 0;
let typingArcadeResolvedWordCount = 0;
let typingArcadeTargets = [];
let typingArcadeCurrentTarget = null;
const TYPING_ARCADE_BASE_ROUND_MS = 12000;
const TYPING_ARCADE_MIN_ROUND_MS = 5000;
const TYPING_ARCADE_SPEED_STEP = 0.1;
const TYPING_ARCADE_MAX_SPEED = 2.5;
const TYPING_ARCADE_MAX_TARGETS = 8;
let selectedSpeakingMode = 'vocabulary';
let selectedDictationMode = 'word';
let dictationStage = 'word';
let testGameHeartsLeft = 3;
let testGameStreakCount = 0;
let testGameXpCount = 0;
let testGameMaxStreak = 0;
let testGameSecondsLeft = 30;
let testGameTimer = null;
let testGameDeadline = 0;
let currentPlaybackRate = 1;
let testRecognition = null;
let sessionActive = false;
let autoNextTimer = null;
let speakingAutoNextTimer = null;
let isTestTransitioning = false;
const autoNextController = createAutoNextController();
const speechStateMachine = createSpeechStateMachine();
const speakingTestFlow = createSpeakingTestFlowState();
let pendingRecordingAfterPlayback = false;
let activeSpeechPlaybackToken = 0;
let activeSpeechSessionToken = 0;
let editingWord = null;
let wordSuggestionItems = [];
let activeSuggestionIndex = -1;
let duplicateHighlightTimer = null;
let currentSupportSynonyms = [];
let currentSupportAntonyms = [];
let currentSupportWordFamily = [];
let currentSupportFixedPhrases = [];
let currentSupportCollocations = [];
let currentSupportSentencePatterns = [];
let currentSupportCommonExpressions = [];
let currentSupportCommonMistakes = [];
let currentMeaningsAnalysis = [];
let activeSupportEditor = { section: '', index: -1 };

function logSpeechEvent(event, detail = {}) {
  const entry = { event, state: speechStateMachine.getState(), detail };
  if (typeof window !== 'undefined') {
    window.__speechDebugLog = window.__speechDebugLog || [];
    window.__speechDebugLog.push(entry);
  }
  console.info('[speech]', entry);
}

function setPlaybackRate(rate) {
  const parsedRate = Number(rate);
  if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
    return;
  }

  currentPlaybackRate = parsedRate;
  const speedSelect = document.getElementById('pronunciation-speed-select');
  if (speedSelect) {
    speedSelect.value = String(currentPlaybackRate);
  }
}

function updateSpeechButtonState() {
  if (!testListen || !testRecord) {
    return;
  }

  const isSpeakingMode = selectedTestMode === 'speaking';
  const isBusy = speechStateMachine.getState() !== SPEECH_STATES.IDLE;
  const isSupported = isSpeechRecognitionSupported();
  const shouldHideRetryOptions = !testRetry || !testSkip || !isSpeakingMode;

  testListen.disabled = isBusy || !isSpeakingMode;
  testRecord.disabled = isBusy || !isSpeakingMode || !isSupported;
  if (shouldHideRetryOptions) {
    testRetry?.classList.add('hidden');
    testSkip?.classList.add('hidden');
  }
}

function cleanupSpeechSession({ preservePending = false } = {}) {
  // Cancel speech synthesis
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  pendingRecordingAfterPlayback = preservePending;
  activeSpeechPlaybackToken += 1;

  // Properly cleanup and destroy voice recognition
  stopVoiceRecognition();

  const activeRecognition = speechStateMachine.getActiveRecognition();
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch (error) {
      console.warn('Failed to abort recognition during cleanup', error);
    }
  }

  speechStateMachine.clearActiveRecognition();
  speechStateMachine.reset();
  updateSpeechButtonState();
  logSpeechEvent('cleanup-session');
}

function updateSoundToggleLabel() {
  if (!soundToggle) {
    return;
  }
  soundToggle.textContent = `🔊 Sound: ${soundEnabled ? 'ON' : 'OFF'}`;
}

async function loadSoundSetting() {
  try {
    soundEnabled = await loadSoundEnabled(SOUND_ENABLED_DEFAULT);
  } catch (error) {
    soundEnabled = SOUND_ENABLED_DEFAULT;
  }
  updateSoundToggleLabel();
}

function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  void saveSoundEnabled(soundEnabled);
  updateSoundToggleLabel();
}

function initializeAudio() {
  [correctAudio, wrongAudio].forEach((audio) => {
    audio.preload = 'auto';
    audio.volume = SOUND_VOLUME;
    audio.loop = false;
  });
}

async function playCorrectSound() {
  if (!soundEnabled) {
    return false;
  }
  return playAudioFeedback(correctAudio, soundEnabled, console.error);
}

async function playWrongSound() {
  if (!soundEnabled) {
    return false;
  }
  return playAudioFeedback(wrongAudio, soundEnabled, console.error);
}

function showPage(pageName) {
  const activePage = [...pages].find((page) => page.classList.contains('active'));
  if (activePage?.id === `page-${pageName}`) {
    return;
  }

  pages.forEach((page) => page.classList.toggle('active', page.id === `page-${pageName}`));
  pageButtons.forEach((button) => button.classList.toggle('active', button.dataset.page === pageName));
  document.querySelectorAll('.mobile-nav-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.page === pageName);
  });

  if (pageName === 'add') {
    const currentTopic = inputTopic.value && inputTopic.value !== ADD_TOPIC_VALUE ? inputTopic.value : DEFAULT_TOPIC;
    refreshAddFormTopicList(currentTopic);
    void renderWordList();
  } else {
    refreshFilterControls();
    if (pageName === 'learn') {
      renderLearnSelection();
    } else if (pageName === 'test') {
      renderTestState();
    }
  }
}

function clearAddFormInputFields() {
  if (inputWord) inputWord.value = '';
  if (inputMeaning) inputMeaning.value = '';
  if (inputEnglishDefinition) inputEnglishDefinition.value = '';
  if (inputPos) inputPos.value = '';
  if (inputIpa) inputIpa.value = '';
  if (inputSynonyms) inputSynonyms.value = '';
  if (inputAntonyms) inputAntonyms.value = '';
  if (inputWordFamily) inputWordFamily.value = '';
  if (inputFixedPhrases) inputFixedPhrases.value = '';
  if (inputExample) inputExample.value = '';
  editingWord = null;
  addFeedback.textContent = '';
  hideWordSuggestions();
  updateDuplicateStatus();
  currentMeaningsAnalysis = [];
  currentSupportSynonyms = [];
  currentSupportAntonyms = [];
  currentSupportWordFamily = [];
  currentSupportFixedPhrases = [];
  currentSupportCollocations = [];
  currentSupportSentencePatterns = [];
  currentSupportCommonExpressions = [];
  currentSupportCommonMistakes = [];
  activeSupportEditor = { section: '', index: -1 };
  renderSupportEditorSections();
}

function resetAddForm() {
  // Clear only input fields, preserve Topic/SubTopic/Type selections
  clearAddFormInputFields();
  addSubmitButton.textContent = 'Lưu từ';
  addSubmitButton.disabled = false;
  addCancelButton.classList.add('hidden');
}

function buildSelectOptions(items, includeAll = false, includeAdd = false) {
  const options = [];
  if (includeAll) {
    options.push({ value: ALL_FILTER_VALUE, label: 'All' });
  }

  items.forEach((item) => {
    options.push({ value: item, label: item });
  });

  if (includeAdd) {
    options.push({ value: ADD_TOPIC_VALUE, label: '+ Add Topic' });
  }

  return options;
}

function populateSelect(selectElement, options, selectedValue) {
  const optionsAreUnchanged = selectElement.options.length === options.length
    && options.every((option, index) => {
      const currentOption = selectElement.options[index];
      return currentOption.value === String(option.value) && currentOption.textContent === String(option.label);
    });

  if (!optionsAreUnchanged) {
    selectElement.innerHTML = options
      .map((option) => `<option value="${option.value}">${option.label}</option>`) // no escaping needed for trusted labels
      .join('');
  }

  if (selectedValue && options.some((option) => option.value === selectedValue)) {
    selectElement.value = selectedValue;
  }
}

function getWordsFromFilters(topic, subTopic) {
  if (!topic && !subTopic) {
    return loadVocabulary();
  }

  return filterVocabularyByTopic(loadVocabulary(), topic || undefined, subTopic || undefined);
}

export function sortVocabularyWords(words, sortBy = 'alphabet') {
  const normalizedWords = [...(words || [])];
  switch (sortBy) {
    case 'reverse-alphabet':
      return normalizedWords.sort((first, second) => second.word.localeCompare(first.word, undefined, { sensitivity: 'base' }));
    case 'status':
      return normalizedWords.sort((first, second) => {
        const firstStatus = first.learned ? 0 : 1;
        const secondStatus = second.learned ? 0 : 1;
        if (firstStatus !== secondStatus) {
          return firstStatus - secondStatus;
        }
        return first.word.localeCompare(second.word, undefined, { sensitivity: 'base' });
      });
    case 'topic':
      return normalizedWords.sort((first, second) => {
        const topicComparison = (first.topic || DEFAULT_TOPIC).localeCompare(second.topic || DEFAULT_TOPIC, undefined, { sensitivity: 'base' });
        if (topicComparison !== 0) {
          return topicComparison;
        }
        const subTopicComparison = (first.subTopic || DEFAULT_SUBTOPIC).localeCompare(second.subTopic || DEFAULT_SUBTOPIC, undefined, { sensitivity: 'base' });
        if (subTopicComparison !== 0) {
          return subTopicComparison;
        }
        return first.word.localeCompare(second.word, undefined, { sensitivity: 'base' });
      });
    default:
      return normalizedWords.sort((first, second) => first.word.localeCompare(second.word, undefined, { sensitivity: 'base' }));
  }
}

function getStoredTopics() {
  const topics = loadTopics();
  return topics.length ? topics : [DEFAULT_TOPIC];
}

function getStoredSubTopics(topic) {
  const subTopics = loadSubTopics(topic);
  return subTopics.length ? subTopics : [DEFAULT_SUBTOPIC];
}

async function addTopicToStorage(topic) {
  const topics = getStoredTopics();
  const normalizedTopic = topic.trim();
  const exists = topics.some((item) => item.toLowerCase() === normalizedTopic.toLowerCase());
  if (exists) {
    throw new Error('Topic đã tồn tại.');
  }
  await saveTopics([...topics, normalizedTopic]);
}

async function addSubTopicToStorage(topic, subTopic) {
  const normalizedTopic = topic.trim();
  const normalizedSubTopic = subTopic.trim();
  const subTopics = getStoredSubTopics(normalizedTopic);
  const exists = subTopics.some((item) => item.toLowerCase() === normalizedSubTopic.toLowerCase());
  if (exists) {
    throw new Error('Sub Topic đã tồn tại.');
  }
  await saveSubTopics([...subTopics, normalizedSubTopic], normalizedTopic);
}

async function promptForNewTopic() {
  const topicName = window.prompt('Nhập tên Topic mới:');
  if (!topicName || !topicName.trim()) {
    return null;
  }

  const normalizedTopic = topicName.trim();
  try {
    await addTopicToStorage(normalizedTopic);
    addFeedback.textContent = '';
    return normalizedTopic;
  } catch (error) {
    addFeedback.textContent = error.message;
    return null;
  }
}

async function promptForNewSubTopic(topic) {
  const subTopicName = window.prompt('Nhập tên Sub Topic mới:');
  if (!subTopicName || !subTopicName.trim()) {
    return null;
  }

  const normalizedSubTopic = subTopicName.trim();
  try {
    await addSubTopicToStorage(topic, normalizedSubTopic);
    addFeedback.textContent = '';
    return normalizedSubTopic;
  } catch (error) {
    addFeedback.textContent = error.message;
    return null;
  }
}

function getActiveTopicValue() {
  return inputTopic.value === ADD_TOPIC_VALUE ? (inputTopic.dataset.previousValue || DEFAULT_TOPIC) : inputTopic.value;
}

function getActiveSubTopicValue() {
  return inputSubtopic.value === ADD_SUBTOPIC_VALUE ? (inputSubtopic.dataset.previousValue || DEFAULT_SUBTOPIC) : inputSubtopic.value;
}

function promptForRenameTopic(topic) {
  const currentTopic = topic || getActiveTopicValue();
  const renamedTopic = window.prompt('Nhập tên Topic mới:', currentTopic);
  if (!renamedTopic || !renamedTopic.trim() || renamedTopic.trim() === currentTopic.trim()) {
    return null;
  }
  return renamedTopic.trim();
}

function promptForRenameSubTopic(topic, subTopic) {
  const topicName = topic || getActiveTopicValue();
  const currentSubTopic = subTopic || getActiveSubTopicValue();
  const renamedSubTopic = window.prompt('Nhập tên Sub Topic mới:', currentSubTopic);
  if (!renamedSubTopic || !renamedSubTopic.trim() || renamedSubTopic.trim() === currentSubTopic.trim()) {
    return null;
  }
  return renamedSubTopic.trim();
}

function refreshAddFormTopicList(selectedTopic = DEFAULT_TOPIC) {
  const topics = getStoredTopics();
  const topicOptions = buildSelectOptions(topics, false, true);
  populateSelect(inputTopic, topicOptions, selectedTopic);

  const topicValue = inputTopic.value === ADD_TOPIC_VALUE ? selectedTopic : inputTopic.value;
  refreshAddFormSubtopicList(topicValue);
}

function refreshAddFormSubtopicList(topic, selectedSubtopic = DEFAULT_SUBTOPIC) {
  const subTopics = getStoredSubTopics(topic);
  const subtopicOptions = subTopics
    .map((sub) => ({ value: sub, label: sub }))
    .concat([{ value: ADD_SUBTOPIC_VALUE, label: '+ Add Sub Topic' }]);
  populateSelect(inputSubtopic, subtopicOptions, selectedSubtopic);
}

function loadAddFormSubtopicListNotSelected(topic) {
  const subTopics = getStoredSubTopics(topic);
  const subtopicOptions = [
    { value: SUBTOPIC_NOT_SELECTED_VALUE, label: 'Vui lòng chọn Sub Topic' }
  ].concat(
    subTopics.map((sub) => ({ value: sub, label: sub }))
  ).concat([{ value: ADD_SUBTOPIC_VALUE, label: '+ Add Sub Topic' }]);
  populateSelect(inputSubtopic, subtopicOptions, SUBTOPIC_NOT_SELECTED_VALUE);
}

function refreshFilterControls() {
  const selectedLearnTopic = learnTopicFilter.value;
  const selectedLearnSubTopic = learnSubtopicFilter.value;
  const selectedTestTopic = testTopicFilter.value;
  const selectedTestSubTopic = testSubtopicFilter.value;
  const topics = getStoredTopics();
  const topicOptions = buildSelectOptions(topics, true, false);
  populateSelect(learnTopicFilter, topicOptions, selectedLearnTopic);
  populateSelect(testTopicFilter, topicOptions, selectedTestTopic);

  updateLearnFilterSubtopics(selectedLearnSubTopic);
  updateTestFilterSubtopics(selectedTestSubTopic);
}

function updateLearnFilterSubtopics(selectedSubTopic = ALL_FILTER_VALUE) {
  const selectedTopic = learnTopicFilter.value;
  const subTopics = getStoredSubTopics(selectedTopic || undefined);
  const options = [{ value: ALL_FILTER_VALUE, label: 'All' }].concat(
    subTopics.map((sub) => ({ value: sub, label: sub })),
  );
  populateSelect(learnSubtopicFilter, options, selectedSubTopic);
}

function updateTestFilterSubtopics(selectedSubTopic = ALL_FILTER_VALUE) {
  const selectedTopic = testTopicFilter.value;
  const subTopics = getStoredSubTopics(selectedTopic || undefined);
  const options = [{ value: ALL_FILTER_VALUE, label: 'All' }].concat(
    subTopics.map((sub) => ({ value: sub, label: sub })),
  );
  populateSelect(testSubtopicFilter, options, selectedSubTopic);
}

function renderWordList() {
  const words = loadVocabulary();
  vocabulary = words;
  updateVocabularyStatistics(words);
  const selectedType = filterTypeSelect?.value || '';
  const searchTerm = wordSearchInput?.value?.trim().toLowerCase() || '';
  let filteredWords = selectedType ? words.filter((entry) => entry.type === selectedType) : words;
  if (searchTerm) {
    filteredWords = filteredWords.filter((entry) => {
      const meaningValues = Object.values(entry.meanings || {})
        .concat([entry.meaning, entry.word, entry.ipa])
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return meaningValues.includes(searchTerm);
    });
  }
  const sortBy = sortBySelect?.value || 'alphabet';
  const sortedWords = sortVocabularyWords(filteredWords, sortBy);
  const html = sortBy === 'topic' ? renderWordListByTopic(sortedWords) : renderWordListAlphabetically(sortedWords);
  wordList.innerHTML = html;
}

function updateVocabularyStatistics(words = loadVocabulary()) {
  const entries = Array.isArray(words) ? words : [];
  const isInitialLoading = !vocabularySyncComplete && entries.length === 0;
  const wordCount = entries.filter((entry) => (entry.type || DEFAULT_TYPE) === 'Word').length;
  const phraseCount = entries.filter((entry) => entry.type === 'Phrase').length;
  const exampleSentences = new Set();
  const topics = new Set();

  entries.forEach((entry) => {
    if (entry.topic) {
      topics.add(entry.topic);
    }

    const candidates = [
      entry.example,
      entry.examples?.basic,
      entry.examples?.conversation,
      entry.examples?.lessonContext,
    ];

    candidates.forEach((sentence) => {
      const normalized = String(sentence || '').trim();
      if (normalized) {
        exampleSentences.add(normalized.toLocaleLowerCase());
      }
    });
  });

  if (statWordCount) statWordCount.textContent = isInitialLoading ? '—' : String(wordCount);
  if (statPhraseCount) statPhraseCount.textContent = isInitialLoading ? '—' : String(phraseCount);
  if (statExampleCount) statExampleCount.textContent = isInitialLoading ? '—' : String(exampleSentences.size);
  if (statTopicCount) statTopicCount.textContent = isInitialLoading ? '—' : String(topics.size);
  if (statLearnedCount) {
    statLearnedCount.textContent = isInitialLoading ? '—' : String(entries.filter((entry) => entry.learned === true).length);
  }
}

function setSyncStatus(state = 'synced', detail = '') {
  if (!syncStatus) {
    return;
  }

  if (syncStatusWatchdog) {
    window.clearTimeout(syncStatusWatchdog);
    syncStatusWatchdog = null;
  }

  syncStatus.classList.toggle('is-syncing', state === 'syncing');
  syncStatus.classList.toggle('is-error', state === 'error');

  if (state === 'syncing') {
    syncStatus.textContent = '🔄 Đang đồng bộ dữ liệu';
    syncStatusWatchdog = window.setTimeout(() => {
      const cachedCount = loadVocabulary().length;
      syncStatus.classList.remove('is-syncing');
      syncStatus.textContent = cachedCount
        ? `⚡ Đang tải dữ liệu Firestore • ${cachedCount} mục offline`
        : '🔄 Đang kết nối Firestore • đang giữ dữ liệu offline';
      syncStatus.title = cachedCount
        ? `${cachedCount} mục trong cache • đang chờ dữ liệu mới nhất`
        : 'Firestore chưa phản hồi; dữ liệu mới vẫn sẽ được lưu offline';
      syncStatusWatchdog = null;
      window.setTimeout(() => {
        if (!vocabularySyncComplete) {
          syncStatus.classList.add('is-error');
          syncStatus.textContent = '⚠️ Đồng bộ chậm';
          syncStatus.title = 'Đang chờ Firestore. Bạn vẫn có thể xem dữ liệu offline.';
        }
      }, 5000);
    }, 3500);
  } else if (state === 'error') {
    syncStatus.textContent = '⚠️ Chưa thể đồng bộ';
    syncStatus.title = detail || 'Không thể kết nối Firestore';
  } else {
    syncStatus.textContent = detail.includes('đồng bộ nền')
      ? '⚡ Dữ liệu đã tải • đồng bộ nền'
      : '✅ Đã đồng bộ Firestore';
    syncStatus.title = detail || '';
  }
}

function renderLanguageSelector() {
  if (!languageSelect) {
    return;
  }

  const options = getLanguageOptions();
  languageSelect.innerHTML = options
    .map((language) => `<option value="${language.code}" ${language.code === getCurrentLanguage() ? 'selected' : ''}>${language.flag} ${language.label}</option>`)
    .join('');
  languageSelect.value = getCurrentLanguage();
  if (languageLabel) {
    languageLabel.textContent = `Ngôn ngữ học: ${getLanguageLabel(getCurrentLanguage())}`;
  }
}

function renderMeaningLanguageSelector() {
  if (!meaningLanguageSelect) {
    return;
  }

  const options = getMeaningLanguageOptions();
  meaningLanguageSelect.innerHTML = options
    .map((language) => `<option value="${language.code}" ${language.code === getCurrentMeaningLanguage() ? 'selected' : ''}>${language.flag} ${language.label}</option>`)
    .join('');
  meaningLanguageSelect.value = getCurrentMeaningLanguage();
}

function getActiveDisplayConfig() {
  return getDisplayConfig(getCurrentLanguage(), getCurrentMeaningLanguage());
}

function autoResizeTextarea(textarea) {
  if (!textarea) {
    return;
  }

  textarea.style.height = 'auto';
  textarea.style.height = `${Math.max(textarea.scrollHeight, 92)}px`;
}

function syncExampleTextareaHeights() {
  [inputExample].forEach((textarea) => autoResizeTextarea(textarea));
}

function updateDynamicLabels() {
  const config = getActiveDisplayConfig();
  const termLabel = document.querySelector('[data-field-label="term"]');
  const pronunciationLabel = document.querySelector('[data-field-label="pronunciation"]');
  const meaningLabel = document.querySelector('[data-field-label="meaning"]');
  const exampleLabel = document.querySelector('[data-field-label="example"]');
  const learnTermLabel = document.querySelector('[data-display-label="term"]');
  const learnMeaningLabel = document.querySelector('[data-display-label="meaning"]');
  const learnExampleLabel = document.querySelector('[data-display-label="example"]');
  const termInput = document.getElementById('input-word');
  const meaningInput = document.getElementById('input-meaning');
  const ipaInput = document.getElementById('input-ipa');
  const synonymInput = document.getElementById('input-synonyms');
  const antonymInput = document.getElementById('input-antonyms');
  const exampleInput = document.getElementById('input-example');

  if (termLabel) {
    termLabel.textContent = config.termLabel;
  }
  if (pronunciationLabel) {
    pronunciationLabel.textContent = config.pronunciationLabel;
  }
  if (meaningLabel) {
    meaningLabel.textContent = config.meaningLabel;
  }
  if (exampleLabel) {
    exampleLabel.textContent = config.exampleLabel;
  }
  if (learnTermLabel) {
    learnTermLabel.textContent = config.termLabel;
  }
  if (learnMeaningLabel) {
    learnMeaningLabel.textContent = config.meaningLabel;
  }
  if (learnExampleLabel) {
    learnExampleLabel.textContent = config.exampleLabel;
  }
  if (termInput) {
    termInput.placeholder = config.termHint || '';
  }
  if (meaningInput) {
    meaningInput.placeholder = config.meaningPlaceholder || '';
  }
  if (ipaInput) {
    ipaInput.placeholder = config.pronunciationPlaceholder || '';
  }
  // definition and collocations removed from form
  if (synonymInput) {
    synonymInput.placeholder = config.synonymPlaceholder || '';
  }
  if (antonymInput) {
    antonymInput.placeholder = config.antonymPlaceholder || '';
  }
  if (exampleInput) {
    exampleInput.placeholder = config.exampleHint || '';
  }
  syncExampleTextareaHeights();
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSupportTable(items, title, columns = [], emptyMessage = '') {
  if (!Array.isArray(items) || items.length === 0) {
    if (emptyMessage) {
      return `
        <div class="support-table-wrapper">
          <div class="support-table-title">${title}</div>
          <p class="support-table-empty">${escapeHtml(emptyMessage)}</p>
        </div>
      `;
    }
    return '';
  }

  const headerLabel = title === 'Từ đồng nghĩa' ? 'Từ đồng nghĩa' : title === 'Từ trái nghĩa' ? 'Từ trái nghĩa' : title;
  const columnHeaders = columns.length ? columns : ['Từ', 'Nghĩa'];
  return `
    <div class="support-table-wrapper">
      <div class="support-table-title">${title}</div>
      <table class="support-table">
        <thead>
          <tr>
            <th>STT</th>
            ${columnHeaders.map((column) => `<th>${escapeHtml(column)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${items
            .map((item, index) => {
              const rowCells = columnHeaders.map((column) => {
                const key = column === 'Từ' || column === 'Cụm từ' || column === 'Word' ? 'word'
                  : column === 'Loại từ' || column === 'Type' ? 'type'
                  : column === 'IPA' ? 'ipa'
                  : column === 'CEFR' ? 'cefr'
                  : column === 'Ví dụ' || column === 'Example' ? 'example'
                  : 'meaning';
                const rawValue = item[key] ?? item.word ?? item.text ?? item.label ?? '';
                const value = typeof rawValue === 'string' ? rawValue : String(rawValue || '');
                return `<td>${escapeHtml(value)}</td>`;
              });
              return `<tr><td>${index + 1}</td>${rowCells.join('')}</tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function mergeSupportLists(currentList = [], parsedList = []) {
  const existingMap = new Map(
    normalizeSupportList(currentList).map((item) => [normalizeWordKey(item.word), item]),
  );

  const merged = new Map(existingMap);
  normalizeSupportList(parsedList).forEach((item) => {
    const key = normalizeWordKey(item.word);
    if (!key) {
      return;
    }
    const existing = existingMap.get(key) || {};
    const type = String(item.type || existing.type || '').trim();
    const ipa = String(item.ipa || existing.ipa || '').trim();
    const cefr = String(item.cefr || existing.cefr || '').trim();
    const example = String(item.example || existing.example || '').trim();
    const nextEntry = {
      word: String(item.word || '').trim(),
      meaning: String(item.meaning || existing.meaning || '').trim(),
      ...(type ? { type } : {}),
      ...(ipa ? { ipa } : {}),
      ...(cefr ? { cefr } : {}),
      ...(example ? { example } : {}),
    };
    merged.set(key, nextEntry);
  });

  return Array.from(merged.values()).filter((entry) => entry && entry.word);
}

function normalizeSupportList(items) {
  if (!items && items !== 0) {
    return [];
  }

  if (Array.isArray(items)) {
    return items
      .map((item) => {
        if (!item && item !== 0) {
          return null;
        }
        if (typeof item === 'string') {
          return { word: item.trim(), meaning: '' };
        }
        if (typeof item === 'object' && item !== null) {
          const type = String(item.type || item.partOfSpeech || item.pos || '').trim();
          const word = String(item.word || item.text || item.label || item.expression || item.value || '').trim();
          const meaning = String(item.meaning || item.translation || item.definition || item.description || item.explanation || '').trim();
          const ipa = String(item.ipa || item.pronunciation || '').trim();
          const cefr = String(item.cefr || item.level || '').trim();
          const example = String(item.example || item.shortExample || item.sample || '').trim();
          const normalized = word ? {
            word,
            meaning,
            ...(type ? { type } : {}),
          } : null;
          if (!normalized) {
            return null;
          }
          if (ipa) {
            normalized.ipa = ipa;
          }
          if (cefr) {
            normalized.cefr = cefr;
          }
          if (example) {
            normalized.example = example;
          }
          return normalized;
        }
        return null;
      })
      .filter((entry) => entry && entry.word);
  }

  if (typeof items === 'string') {
    return items
      .split(/\n|,|;/)
      .map((item) => ({ word: String(item || '').trim(), meaning: '' }))
      .filter((entry) => entry.word);
  }

  if (typeof items === 'object' && items !== null) {
    const type = String(items.type || items.partOfSpeech || items.pos || '').trim();
    const word = String(items.word || items.text || items.label || items.expression || items.value || '').trim();
    const meaning = String(items.meaning || items.translation || items.definition || items.description || items.explanation || '').trim();
    const ipa = String(items.ipa || items.pronunciation || '').trim();
    const cefr = String(items.cefr || items.level || '').trim();
    const example = String(items.example || items.shortExample || items.sample || '').trim();
    const normalized = word ? [{ word, meaning, ...(type ? { type } : {}) }] : [];
    if (!normalized.length) {
      return [];
    }
    if (ipa) {
      normalized[0].ipa = ipa;
    }
    if (cefr) {
      normalized[0].cefr = cefr;
    }
    if (example) {
      normalized[0].example = example;
    }
    return normalized;
  }

  return [];
}

function renderSupportEditorSections() {
  if (!aiExpansionEditor) {
    return;
  }

  const sections = [
    // === MEANINGS ANALYSIS CARD ===
    ...(currentMeaningsAnalysis.length > 0 ? [{
      key: 'meaningsAnalysis',
      title: '📊 Meanings Analysis',
      subtitle: `Phát hiện ${currentMeaningsAnalysis.length} nghĩa — mỗi nghĩa có dữ liệu riêng`,
      emptyMessage: 'Chạy "✨ Tạo tất cả" để phân tích.',
      items: [],
      fields: [],
    }] : []),
    {
      key: 'wordFamily',
      title: 'Word Family',
      subtitle: 'Verb / Noun / Adjective / Adverb',
      emptyMessage: 'Chưa có mục nào.',
      items: currentSupportWordFamily,
      fields: [
        { id: 'word', label: 'Từ', placeholder: 'explain' },
        { id: 'type', label: 'Loại từ', placeholder: 'Verb' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'giải thích' },
        { id: 'ipa', label: 'IPA', placeholder: '/ɪkˈspleɪn/' },
        { id: 'cefr', label: 'CEFR', placeholder: 'B2' },
        { id: 'example', label: 'Ví dụ', placeholder: 'Please explain it.' },
      ],
    },
    {
      key: 'synonyms',
      title: 'Synonyms',
      subtitle: '5–15 từ đồng nghĩa',
      emptyMessage: 'Chưa có từ đồng nghĩa nào.',
      items: currentSupportSynonyms,
      fields: [
        { id: 'word', label: 'Từ', placeholder: 'clarify' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'giải thích rõ' },
        { id: 'ipa', label: 'IPA', placeholder: '/ˈklærɪfaɪ/' },
        { id: 'cefr', label: 'CEFR', placeholder: 'B2' },
        { id: 'example', label: 'Ví dụ', placeholder: 'Can you clarify that?' },
      ],
    },
    {
      key: 'antonyms',
      title: 'Antonyms',
      subtitle: '3–10 từ trái nghĩa',
      emptyMessage: 'Chưa có từ trái nghĩa nào.',
      items: currentSupportAntonyms,
      fields: [
        { id: 'word', label: 'Từ', placeholder: 'confuse' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'làm rối' },
        { id: 'ipa', label: 'IPA', placeholder: '/kənˈfjuːz/' },
        { id: 'cefr', label: 'CEFR', placeholder: 'B1' },
        { id: 'example', label: 'Ví dụ', placeholder: 'The message confused me.' },
      ],
    },
    {
      key: 'collocations',
      title: 'Collocations',
      subtitle: 'Cụm từ phổ biến',
      emptyMessage: 'Chưa có collocation nào.',
      items: currentSupportCollocations,
      fields: [
        { id: 'word', label: 'Cụm từ', placeholder: 'make a decision' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'đưa ra quyết định' },
        { id: 'example', label: 'Ví dụ', placeholder: 'We need to make a decision.' },
      ],
    },
    {
      key: 'sentencePatterns',
      title: 'Sentence Patterns',
      subtitle: 'Mẫu câu thường gặp',
      emptyMessage: 'Chưa có mẫu câu nào.',
      items: currentSupportSentencePatterns,
      fields: [
        { id: 'word', label: 'Pattern', placeholder: 'act as + N' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'đóng vai là ai đó' },
        { id: 'example', label: 'Ví dụ', placeholder: 'She can act as a teacher.' },
      ],
    },
    {
      key: 'commonExpressions',
      title: 'Common Expressions',
      subtitle: 'Thành ngữ / biểu thức',
      emptyMessage: 'Chưa có biểu thức nào.',
      items: currentSupportCommonExpressions,
      fields: [
        { id: 'word', label: 'Expression', placeholder: 'actions speak louder than words' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'hành động nói nhiều hơn lời nói' },
        { id: 'example', label: 'Ví dụ', placeholder: 'Actions speak louder than words.' },
      ],
    },
    {
      key: 'commonMistakes',
      title: 'Common Mistakes',
      subtitle: 'Lỗi người học hay mắc',
      emptyMessage: 'Chưa có lỗi nào.',
      items: currentSupportCommonMistakes,
      fields: [
        { id: 'word', label: 'Lỗi', placeholder: 'make an action' },
        { id: 'meaning', label: 'Nghĩa', placeholder: 'sai' },
        { id: 'example', label: 'Ví dụ', placeholder: 'We need to make an action.' },
      ],
    },
  ];

  aiExpansionEditor.innerHTML = sections.map((section) => {
    const renderedItems = (section.items || []).map((entry, index) => `
      <div class="support-editor-row">
        <div class="support-editor-row-main">
          <div class="support-editor-row-title">${escapeHtml(entry.word || '')}</div>
          <div class="support-editor-row-meta">
            ${entry.type ? `<span>${escapeHtml(entry.type)}</span>` : ''}
            ${entry.meaning ? `<span>${escapeHtml(entry.meaning)}</span>` : ''}
            ${entry.ipa ? `<span>IPA: ${escapeHtml(entry.ipa)}</span>` : ''}
            ${entry.cefr ? `<span>CEFR: ${escapeHtml(entry.cefr)}</span>` : ''}
            ${entry.example ? `<span>${escapeHtml(entry.example)}</span>` : ''}
          </div>
        </div>
        <div class="support-editor-actions">
          <button type="button" class="secondary-button small-button" data-support-action="edit" data-support-section="${section.key}" data-support-index="${index}">Edit</button>
          <button type="button" class="secondary-button small-button" data-support-action="delete" data-support-section="${section.key}" data-support-index="${index}">Delete</button>
        </div>
      </div>
    `).join('');

    return `
      <div class="support-editor-card">
        <div class="support-editor-header">
          <div>
            <div class="support-editor-title">${escapeHtml(section.title)}</div>
            <div class="support-editor-subtitle">${escapeHtml(section.subtitle)}</div>
          </div>
          <button type="button" class="secondary-button small-button" data-support-action="add" data-support-section="${section.key}">+ Add</button>
        </div>
        <div class="support-editor-form hidden" data-support-form="${section.key}">
          ${section.fields.map((field) => `
            <label class="support-editor-field">
              <span>${escapeHtml(field.label)}</span>
              <input type="text" data-support-field="${field.id}" data-support-section="${section.key}" placeholder="${escapeHtml(field.placeholder)}" />
            </label>
          `).join('')}
          <div class="support-editor-actions">
            <button type="button" class="primary-button small-button" data-support-action="save" data-support-section="${section.key}">Save</button>
            <button type="button" class="secondary-button small-button" data-support-action="cancel" data-support-section="${section.key}">Cancel</button>
          </div>
        </div>
        <div class="support-editor-list">
          ${renderedItems || `<div class="support-editor-empty">${escapeHtml(section.emptyMessage)}</div>`}
        </div>
      </div>
    `;
  }).join('');

  syncSupportInputFields();
}

function syncSupportInputFields() {
  if (inputSynonyms) {
    inputSynonyms.value = currentSupportSynonyms.map((item) => item.word).filter(Boolean).join(', ');
  }
  if (inputAntonyms) {
    inputAntonyms.value = currentSupportAntonyms.map((item) => item.word).filter(Boolean).join(', ');
  }
  if (inputWordFamily) {
    inputWordFamily.value = currentSupportWordFamily.map((item) => item.word).filter(Boolean).join(', ');
  }
  if (inputFixedPhrases) {
    inputFixedPhrases.value = currentSupportFixedPhrases.map((item) => item.word).filter(Boolean).join(', ');
  }
}

function getSupportSectionItems(section) {
  switch (section) {
    case 'synonyms': return currentSupportSynonyms;
    case 'antonyms': return currentSupportAntonyms;
    case 'wordFamily': return currentSupportWordFamily;
    case 'collocations': return currentSupportCollocations;
    case 'sentencePatterns': return currentSupportSentencePatterns;
    case 'commonExpressions': return currentSupportCommonExpressions;
    case 'commonMistakes': return currentSupportCommonMistakes;
    default: return currentSupportFixedPhrases;
  }
}

function setSupportSectionItems(section, items) {
  switch (section) {
    case 'synonyms': currentSupportSynonyms = items; break;
    case 'antonyms': currentSupportAntonyms = items; break;
    case 'wordFamily': currentSupportWordFamily = items; break;
    case 'collocations': currentSupportCollocations = items; break;
    case 'sentencePatterns': currentSupportSentencePatterns = items; break;
    case 'commonExpressions': currentSupportCommonExpressions = items; break;
    case 'commonMistakes': currentSupportCommonMistakes = items; break;
    default: currentSupportFixedPhrases = items; break;
  }
}

function getSupportEditorForm(section) {
  return aiExpansionEditor?.querySelector(`[data-support-form="${section}"]`);
}

function openSupportEditor(section, index = -1) {
  const form = getSupportEditorForm(section);
  if (!form) {
    return;
  }
  activeSupportEditor = { section, index };
  const items = getSupportSectionItems(section);
  const entry = typeof index === 'number' && index >= 0 ? items[index] : null;
  form.classList.remove('hidden');
  form.querySelectorAll('[data-support-field]').forEach((input) => {
    const fieldId = input.getAttribute('data-support-field');
    let value = '';
    if (entry) {
      value = String(entry[fieldId] || '').trim();
    }
    input.value = value;
  });
}

function closeSupportEditor(section) {
  const form = getSupportEditorForm(section);
  if (!form) {
    return;
  }
  form.classList.add('hidden');
  activeSupportEditor = { section: '', index: -1 };
}

function saveSupportEditorEntry() {
  const section = activeSupportEditor.section;
  if (!section) {
    return;
  }
  const form = getSupportEditorForm(section);
  if (!form) {
    return;
  }

  const values = {};
  form.querySelectorAll('[data-support-field]').forEach((input) => {
    const fieldId = input.getAttribute('data-support-field');
    values[fieldId] = input.value.trim();
  });

  const word = values.word || '';
  if (!word) {
    return;
  }

  const nextEntry = { word };
  if (values.meaning) nextEntry.meaning = values.meaning;
  if (section === 'wordFamily' && values.type) nextEntry.type = values.type;
  if (values.ipa) nextEntry.ipa = values.ipa;
  if (values.cefr) nextEntry.cefr = values.cefr;
  if (values.example) nextEntry.example = values.example;

  const items = [...getSupportSectionItems(section)];
  if (activeSupportEditor.index >= 0 && activeSupportEditor.index < items.length) {
    items[activeSupportEditor.index] = nextEntry;
  } else {
    items.push(nextEntry);
  }
  setSupportSectionItems(section, items);
  syncSupportInputFields();
  renderSupportEditorSections();
  closeSupportEditor(section);
}

function handleSupportEditorAction(event) {
  const button = event.target.closest('button[data-support-action]');
  if (!button || !aiExpansionEditor?.contains(button)) {
    return;
  }

  const action = button.getAttribute('data-support-action');
  const section = button.getAttribute('data-support-section');
  const index = Number(button.getAttribute('data-support-index') || '-1');

  if (action === 'add') {
    openSupportEditor(section);
  } else if (action === 'edit') {
    openSupportEditor(section, index);
  } else if (action === 'delete') {
    const items = [...getSupportSectionItems(section)];
    items.splice(index, 1);
    setSupportSectionItems(section, items);
    syncSupportInputFields();
    renderSupportEditorSections();
  } else if (action === 'save') {
    saveSupportEditorEntry();
  } else if (action === 'cancel') {
    closeSupportEditor(section);
  }
}

function renderWordCard(entry) {
  const config = getActiveDisplayConfig();
  const meaningValue = getMeaningDisplayValue(entry, getCurrentMeaningLanguage());
  const exampleValue = entry.example || entry.basicExample || entry.examples?.basic || entry.examples?.example || '';
  const synonyms = normalizeSupportList(entry.synonyms);
  const antonyms = normalizeSupportList(entry.antonyms);
  const wordFamily = normalizeSupportList(entry.wordFamily);
  const fixedPhrases = normalizeSupportList(entry.fixedExpressions || entry.fixedPhrases);
  return `
    <div class="word-item" data-word="${escapeHtml(entry.word)}" data-doc-id="${escapeHtml(entry.docId || '')}">
      <div>
        <h3>${escapeHtml(entry.word)}</h3>
        <p><strong>Type:</strong> ${escapeHtml(entry.type || DEFAULT_TYPE)}</p>
        <p><strong>Topic:</strong> ${escapeHtml(entry.topic)}</p>
        <p><strong>Sub Topic:</strong> ${escapeHtml(entry.subTopic)}</p>
        <p><strong>${config.pronunciationLabel}:</strong> ${escapeHtml(entry.ipa || entry.pronunciation || '—')}</p>
        <p><strong>${config.meaningLabel}:</strong> ${escapeHtml(meaningValue)}</p>
        <p class="word-example"><strong>${config.exampleLabel}:</strong> ${escapeHtml(exampleValue || '—')}</p>
        <p><strong>Trạng thái:</strong> ${entry.learned ? 'Đã thuộc' : 'Chưa thuộc'}</p>
      </div>
      <div class="word-support-tables">
        ${renderSupportTable(synonyms, 'Đồng nghĩa', ['Từ', 'Nghĩa'])}
        ${renderSupportTable(antonyms, 'Trái nghĩa', ['Từ', 'Nghĩa'])}
        ${renderSupportTable(wordFamily, 'Họ từ', ['Từ', 'Loại từ', 'Nghĩa', 'IPA', 'CEFR', 'Ví dụ'], 'Không có họ từ.')}
        ${renderSupportTable(fixedPhrases, 'Cụm từ cố định', ['Cụm từ', 'Nghĩa'], 'Không có cụm từ cố định.')}
      </div>
      <div class="word-actions">
        <button type="button" class="edit-word secondary-button">✏ Edit</button>
        <button type="button" class="delete-word">🗑 Delete</button>
      </div>
    </div>
  `;
}

function renderWordListAlphabetically(words) {
  if (!words.length) {
    return '<p class="feedback">Chưa có từ nào. Thêm từ ngay để bắt đầu học.</p>';
  }

  const sortedWords = [...words].sort((first, second) => first.word.localeCompare(second.word, undefined, { sensitivity: 'base' }));
  const grouped = sortedWords.reduce((acc, entry) => {
    const letter = entry.word ? entry.word.charAt(0).toUpperCase() : '';
    if (!acc[letter]) {
      acc[letter] = [];
    }
    acc[letter].push(entry);
    return acc;
  }, {});

  return Object.keys(grouped)
    .sort()
    .map((letter) => `
      <section class="alphabet-group">
        <h3 class="word-group-heading">${letter}</h3>
        ${grouped[letter].map(renderWordCard).join('')}
      </section>
    `)
    .join('');
}
function renderWordListByTopic(words) {
  if (!words.length) {
    return '<p class="feedback">Chưa có từ nào. Thêm từ ngay để bắt đầu học.</p>';
  }

  const sortedWords = [...words].sort((first, second) => {
    const categoryComparison = (first.category || first.topic || DEFAULT_TOPIC).localeCompare(second.category || second.topic || DEFAULT_TOPIC, undefined, { sensitivity: 'base' });
    if (categoryComparison !== 0) {
      return categoryComparison;
    }
    const topicComparison = (first.topic || DEFAULT_TOPIC).localeCompare(second.topic || DEFAULT_TOPIC, undefined, { sensitivity: 'base' });
    if (topicComparison !== 0) {
      return topicComparison;
    }
    const subTopicComparison = (first.subTopic || DEFAULT_SUBTOPIC).localeCompare(second.subTopic || DEFAULT_SUBTOPIC, undefined, { sensitivity: 'base' });
    if (subTopicComparison !== 0) {
      return subTopicComparison;
    }
    return first.word.localeCompare(second.word, undefined, { sensitivity: 'base' });
  });

  const groupedByCategory = sortedWords.reduce((categoryAcc, entry) => {
    const category = entry.category || entry.topic || DEFAULT_TOPIC;
    const topic = entry.topic || DEFAULT_TOPIC;
    const subTopic = entry.subTopic || DEFAULT_SUBTOPIC;
    categoryAcc[category] = categoryAcc[category] || {};
    categoryAcc[category][topic] = categoryAcc[category][topic] || {};
    categoryAcc[category][topic][subTopic] = categoryAcc[category][topic][subTopic] || [];
    categoryAcc[category][topic][subTopic].push(entry);
    return categoryAcc;
  }, {});

  return Object.keys(groupedByCategory)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    .map((category) => `
      <section class="topic-group">
        <h2 class="topic-heading">📁 ${category}</h2>
        ${Object.keys(groupedByCategory[category])
          .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
          .map((topic) => `
            <div class="subtopic-group">
              <h3 class="subtopic-heading">▶ ${topic}</h3>
              ${Object.keys(groupedByCategory[category][topic])
                .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
                .map((subTopic) => {
                  const entries = groupedByCategory[category][topic][subTopic];
                  const wordsSection = entries.filter((entry) => entry.type === 'Word');
                  const phrasesSection = entries.filter((entry) => entry.type === 'Phrase');
                  return `
                    <div class="subtopic-group nested">
                      <h4 class="subtopic-heading">• ${subTopic}</h4>
                      ${wordsSection.length ? `<div class="type-group"><h5>Words</h5>${wordsSection.map(renderWordCard).join('')}</div>` : ''}
                      ${phrasesSection.length ? `<div class="type-group"><h5>Phrases</h5>${phrasesSection.map(renderWordCard).join('')}</div>` : ''}
                    </div>
                  `;
                })
                .join('')}
            </div>
          `)
          .join('')}
      </section>
    `)
    .join('');
}

function createLearnSelectionItem(entry) {
  const item = document.createElement('div');
  item.className = 'select-item';
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'learn-word';
  const text = document.createElement('span');
  label.append(input, text);
  item.append(label);
  updateLearnSelectionItem(item, entry);
  return item;
}

function updateLearnSelectionItem(item, entry) {
  const input = item.firstElementChild.firstElementChild;
  const text = input.nextElementSibling;
  const wordKey = entry.docId ? `doc:${entry.docId}` : `word:${normalizeWordKey(entry.word)}`;
  const label = `${formatLearnLabel(entry)} • ${entry.topic} / ${entry.subTopic}`;

  if (item.dataset.wordKey !== wordKey) {
    item.dataset.wordKey = wordKey;
  }
  if (input.value !== entry.word) {
    input.value = entry.word;
  }
  if (text.textContent !== label) {
    text.textContent = label;
  }
}

function renderLearnSelection(allWords = loadVocabulary()) {
  vocabulary = allWords;
  const topic = learnTopicFilter.value || undefined;
  const subTopic = learnSubtopicFilter.value || undefined;
  const words = filterVocabularyByTopic(allWords, topic, subTopic);
  const previousScrollTop = learnSelection.scrollTop;

  if (!words.length) {
    const emptyState = document.createElement('p');
    emptyState.className = 'feedback learn-empty-state';
    emptyState.textContent = 'Không có từ để luyện. Vui lòng thêm từ mới hoặc thay đổi bộ lọc.';
    learnSelection.replaceChildren(emptyState);
    return;
  }

  learnSelection.querySelector('.learn-empty-state')?.remove();
  const itemsByKey = new Map(
    [...learnSelection.children]
      .filter((item) => item.classList.contains('select-item') && item.dataset.wordKey)
      .map((item) => [item.dataset.wordKey, item]),
  );

  words.forEach((entry, index) => {
    const wordKey = entry.docId ? `doc:${entry.docId}` : `word:${normalizeWordKey(entry.word)}`;
    const item = itemsByKey.get(wordKey) || createLearnSelectionItem(entry);
    itemsByKey.delete(wordKey);
    updateLearnSelectionItem(item, entry);

    const currentItemAtIndex = learnSelection.children[index];
    if (currentItemAtIndex !== item) {
      learnSelection.insertBefore(item, currentItemAtIndex || null);
    }
  });

  itemsByKey.forEach((item) => item.remove());
  learnSelection.scrollTop = previousScrollTop;
}

function updateLearnQueueFromVocabulary(words) {
  if (!learnQueue.length) {
    return;
  }

  const latestEntries = new Map(words.map((entry) => [normalizeWordKey(entry.word), entry]));
  const currentEntry = learnQueue[currentLearnIndex];
  const latestCurrentEntry = latestEntries.get(normalizeWordKey(currentEntry?.word));
  const displayChanged = latestCurrentEntry && currentEntry && (
    currentEntry.word !== latestCurrentEntry.word
    || currentEntry.example !== latestCurrentEntry.example
    || getMeaningDisplayValue(currentEntry, getCurrentMeaningLanguage())
      !== getMeaningDisplayValue(latestCurrentEntry, getCurrentMeaningLanguage())
  );

  learnQueue = learnQueue.map((entry) => latestEntries.get(normalizeWordKey(entry.word)) || entry);
  if (displayChanged && document.getElementById('page-learn').classList.contains('active')) {
    updateLearnDisplay();
  }
}

function renderTestState() {
  const allWords = loadVocabulary();
  vocabulary = allWords;
  const words = getWordsFromFilters(testTopicFilter.value, testSubtopicFilter.value);
  testFeedback.textContent = words.length ? '' : 'Không có từ để test theo bộ lọc hiện tại. Vui lòng chọn lại.';
}

function setLearnSessionVisibility(visible) {
  learnSession.classList.toggle('hidden', !visible);
  sessionActive = visible;
}

function setTestSessionVisibility(visible) {
  testSession.classList.toggle('hidden', !visible);
  testSetupCard.classList.toggle('hidden', visible && selectedTestMode === 'game' && gameInputMode === 'arcade');
  if (!visible) {
    testSummary.classList.add('hidden');
  }
}

function clearLearnSpellingAnimation() {
  if (learnSpellingTimer) {
    window.clearTimeout(learnSpellingTimer);
  }
  if (learnSpellingStepTimer) {
    window.clearTimeout(learnSpellingStepTimer);
  }
  learnSpellingTimer = null;
  learnSpellingStepTimer = null;
}

function renderLearnWordDisplay(entry, highlightIndex = -1) {
  if (!entry) {
    return;
  }

  if (isHiddenWord) {
    displayWord.textContent = '••••••';
    return;
  }

  const mode = normalizeLearnReadingMode(learnReadingMode?.value || selectedLearnReadingMode);
  if (mode !== 'spelling') {
    displayWord.textContent = entry.word;
    return;
  }

  const letters = getSpellingSequence(entry.word);
  displayWord.innerHTML = letters
    .map((letter, index) => {
      const isActive = index <= highlightIndex;
      return `<span class="spelling-letter${isActive ? ' active' : ''}">${letter}</span>`;
    })
    .join('');
}

function updateLearnDisplay() {
  const currentEntry = learnQueue[currentLearnIndex];
  displayMeaning.textContent = getMeaningDisplayValue(currentEntry, getCurrentMeaningLanguage());
  displayExample.textContent = currentEntry.example;
  renderLearnWordDisplay(currentEntry);
  learnToggle.textContent = isHiddenWord ? 'Hiện từ' : 'Ẩn từ';
  sessionCounter.textContent = `Từ ${currentLearnIndex + 1} / ${learnQueue.length}`;
  const progressPercent = Math.round(((currentLearnIndex + 1) / learnQueue.length) * 100);
  learnProgress.style.width = `${progressPercent}%`;
}

function speakLearnWord(entry) {
  if (!entry || !('speechSynthesis' in window)) {
    return false;
  }

  const synth = window.speechSynthesis;
  const mode = normalizeLearnReadingMode(learnReadingMode?.value || selectedLearnReadingMode);
  clearLearnSpellingAnimation();
  synth.cancel();

  if (mode !== 'spelling') {
    const utterance = createSpeechUtterance(entry.word, getCurrentLanguage(), { rate: 0.8, pitch: 1 });
    utterance.onstart = () => {
      if (learnMessage) {
        learnMessage.textContent = 'Đang phát âm...';
      }
    };
    utterance.onerror = () => {
      if (learnMessage) {
        learnMessage.textContent = 'Không thể phát âm từ này lúc này.';
      }
    };
    utterance.onend = () => {
      if (learnMessage) {
        learnMessage.textContent = '';
      }
    };
    synth.speak(utterance);
    return true;
  }

  const letters = getSpellingSequence(entry.word);
  if (!letters.length) {
    return false;
  }

  const letterPauseMs = 500;
  const finishPauseMs = 800;
  let index = 0;
  learnSpellingRunId += 1;
  const currentRunId = learnSpellingRunId;

  const updateHighlight = (nextIndex) => {
    if (currentRunId !== learnSpellingRunId) {
      return;
    }
    renderLearnWordDisplay(entry, nextIndex);
  };

  const speakNextLetter = () => {
    if (currentRunId !== learnSpellingRunId || index >= letters.length) {
      return;
    }

    const letterUtterance = createSpeechUtterance(letters[index], getCurrentLanguage(), { rate: 0.8, pitch: 1 });
    letterUtterance.onstart = () => {
      if (learnMessage) {
        learnMessage.textContent = 'Đang phát âm...';
      }
    };
    letterUtterance.onerror = () => {
      if (learnMessage) {
        learnMessage.textContent = 'Không thể phát âm từ này lúc này.';
      }
    };
    letterUtterance.onend = () => {
      if (currentRunId !== learnSpellingRunId) {
        return;
      }
      updateHighlight(index);
      index += 1;
      if (index < letters.length) {
        learnSpellingStepTimer = window.setTimeout(speakNextLetter, letterPauseMs);
      } else {
        learnSpellingTimer = window.setTimeout(() => {
          if (currentRunId !== learnSpellingRunId) {
            return;
          }
          const wholeWordUtterance = createSpeechUtterance(entry.word, getCurrentLanguage(), { rate: 0.8, pitch: 1 });
          wholeWordUtterance.onstart = () => {
            if (learnMessage) {
              learnMessage.textContent = 'Đang phát âm...';
            }
          };
          wholeWordUtterance.onerror = () => {
            if (learnMessage) {
              learnMessage.textContent = 'Không thể phát âm từ này lúc này.';
            }
          };
          wholeWordUtterance.onend = () => {
            if (learnMessage) {
              learnMessage.textContent = '';
            }
          };
          synth.speak(wholeWordUtterance);
          renderLearnWordDisplay(entry, letters.length - 1);
        }, finishPauseMs);
      }
    };
    synth.speak(letterUtterance);
  };

  renderLearnWordDisplay(entry, -1);
  speakNextLetter();
  return true;
}

// Normalize user input so comparisons are robust across punctuation and casing.
function normalizeText(value) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function testTimeout(callback, delay) {
  window.setTimeout(callback, delay);
}

function cancelAutoNext() {
  autoNextController.cancel();
  autoNextTimer = null;
}

function cancelSpeakingAutoNext() {
  if (speakingAutoNextTimer !== null) {
    window.clearInterval(speakingAutoNextTimer);
    speakingAutoNextTimer = null;
  }
}

function cancelTestGameTimer() {
  if (testGameTimer !== null) {
    window.clearInterval(testGameTimer);
    testGameTimer = null;
  }
  testGameDeadline = 0;
}

function startTestGameTimer() {
  cancelTestGameTimer();
  testGameSecondsLeft = 30;
  testGameDeadline = Date.now() + (testGameSecondsLeft * 1000);
  if (testGameTime) {
    testGameTime.textContent = `${testGameSecondsLeft}s`;
    testGameTime.classList.remove('timer-warning');
  }

  testGameTimer = window.setInterval(() => {
    if (selectedTestMode !== 'game' || !sessionActive || isTestTransitioning) {
      cancelTestGameTimer();
      return;
    }

    testGameSecondsLeft = Math.max(0, Math.ceil((testGameDeadline - Date.now()) / 1000));
    if (testGameTime) {
      testGameTime.textContent = `${testGameSecondsLeft}s`;
      testGameTime.classList.toggle('timer-warning', testGameSecondsLeft <= 10);
    }

    if (testGameSecondsLeft <= 0) {
      cancelTestGameTimer();
      handleTestGameTimeout();
    }
  }, 250);
}

function startSpeakingAutoNext() {
  cancelSpeakingAutoNext();

  if (selectedTestMode !== 'speaking' || !sessionActive) {
    return;
  }

  const startedAt = Date.now();
  const updateCountdown = () => {
    if (selectedTestMode !== 'speaking' || !sessionActive) {
      cancelSpeakingAutoNext();
      return;
    }

    const elapsedMs = Date.now() - startedAt;
    const secondsLeft = Math.max(0, Math.ceil((AUTO_NEXT_DELAY - elapsedMs) / 1000));

    if (secondsLeft <= 0) {
      cancelSpeakingAutoNext();
      proceedToNextTestQuestion();
      return;
    }

    testMessage.textContent = `✅ Chính xác. Chuyển câu sau: ${secondsLeft}...`;
  };

  updateCountdown();
  speakingAutoNextTimer = window.setInterval(updateCountdown, 1000);
}

function startAutoNext() {
  cancelAutoNext();
  autoNextTimer = autoNextController;
  autoNextController.start(
    () => {
      proceedToNextTestQuestion();
    },
    AUTO_NEXT_DELAY_SECONDS,
    (remainingSeconds) => {
      if (selectedTestMode !== 'dictation' || !sessionActive) {
        return;
      }
      testMessage.textContent = `✅ Chính xác. Chuyển câu sau: ${remainingSeconds}...`;
    },
  );
}

// Toggle the active test mode between speaking and dictation.
function setSelectedTestMode(mode) {
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  isTestTransitioning = false;
  if (mode === 'typing-arcade') {
    mode = 'game';
    gameInputMode = 'arcade';
  }
  selectedTestMode = mode;
  selectedSpeakingMode = normalizeSpeakingMode(speakingModeSelect?.value || selectedSpeakingMode);
  selectedDictationMode = normalizeDictationMode(dictationModeSelect?.value || selectedDictationMode);
  testModeGame?.classList.toggle('active-mode', mode === 'game' && gameInputMode !== 'arcade');
  testModeTypingArcade?.classList.toggle('active-mode', mode === 'game' && gameInputMode === 'arcade');
  testModeSpeaking.classList.toggle('active-mode', mode === 'speaking');
  testModeDictation.classList.toggle('active-mode', mode === 'dictation');
  speakingModeWrapper?.classList.toggle('hidden', mode !== 'speaking');
  dictationModeWrapper?.classList.toggle('hidden', mode !== 'dictation');
  gameFormatPicker?.classList.toggle('hidden', mode !== 'game');
  typingArcadeSettings?.classList.toggle('hidden', mode !== 'game' || gameInputMode !== 'arcade');

  if (mode === 'game') {
    testRecord.disabled = false;
    updateGameFormatSelection();
    updateSpeechButtonState();
    return;
  }

  if (mode === 'speaking' && !isSpeechRecognitionSupported()) {
    testRecord.disabled = true;
    testModeHint.textContent = getSpeechRecognitionUnsupportedMessage();
    updateSpeechButtonState();
    return;
  }

  testRecord.disabled = false;
  testModeHint.textContent = mode === 'speaking' ? 'Chế độ Speaking Test đã được chọn.' : 'Chế độ Dictation Test đã được chọn.';
  updateSpeechButtonState();
}

function updateGameFormatSelection() {
  gameFormatChoice?.classList.toggle('active-mode', gameInputMode === 'choice');
  gameFormatTyping?.classList.toggle('active-mode', gameInputMode === 'typing');
  gameFormatArcade?.classList.toggle('active-mode', gameInputMode === 'arcade');
  gameFormatChoice?.setAttribute('aria-pressed', String(gameInputMode === 'choice'));
  gameFormatTyping?.setAttribute('aria-pressed', String(gameInputMode === 'typing'));
  gameFormatArcade?.setAttribute('aria-pressed', String(gameInputMode === 'arcade'));
  typingArcadeSettings?.classList.toggle('hidden', selectedTestMode !== 'game' || gameInputMode !== 'arcade');
  if (selectedTestMode === 'game') {
    const hints = {
      choice: 'Chế độ Chọn đáp án: chọn nghĩa đúng để ghi điểm.',
      typing: 'Chế độ Gõ từ: đọc nghĩa gợi ý rồi nhập từ vựng trước khi hết giờ.',
      arcade: 'Chế độ Bắn từ: dùng 10 ngón gõ từ đang rơi trước khi chạm vạch.',
    };
    testModeHint.textContent = hints[gameInputMode];
  }
}

function cancelTypingArcade() {
  if (typingArcadeFrame !== null) {
    window.cancelAnimationFrame(typingArcadeFrame);
    typingArcadeFrame = null;
  }
  if (typingArcadeTransitionTimer !== null) {
    window.clearTimeout(typingArcadeTransitionTimer);
    typingArcadeTransitionTimer = null;
  }
  typingArcadeRoundActive = false;
  typingArcadePausedAt = 0;
  typingArcadeTargets = [];
  typingArcadeCurrentTarget = null;
  typingArcadeTargetLayer.replaceChildren();
  setTypingArcadePaused(false);
  typingArcadePauseButton.disabled = false;
}

function setTypingArcadePaused(paused) {
  typingArcadePaused = paused;
  typingArcadePauseOverlay.classList.toggle('hidden', !paused);
  typingArcadePauseButton.textContent = paused ? '▶ Tiếp tục' : '⏸ Tạm ngừng';
  typingArcadePauseButton.setAttribute('aria-pressed', String(paused));
}

function toggleTypingArcadePause() {
  if (!typingArcadeRoundActive) {
    return;
  }

  if (typingArcadePaused) {
    const pausedDuration = Date.now() - typingArcadePausedAt;
    typingArcadeTargets.forEach((target) => {
      if (target.status === 'active') {
        target.startedAt += pausedDuration;
      }
    });
    typingArcadePausedAt = 0;
    setTypingArcadePaused(false);
    typingArcadeInput.disabled = false;
    typingArcadeInput.focus();
    typingArcadeFrame = window.requestAnimationFrame(animateTypingArcadeRound);
    return;
  }

  typingArcadePausedAt = Date.now();
  setTypingArcadePaused(true);
  typingArcadeInput.disabled = true;
  if (typingArcadeFrame !== null) {
    window.cancelAnimationFrame(typingArcadeFrame);
    typingArcadeFrame = null;
  }
}

function animateTypingArcadeRound() {
  typingArcadeFrame = null;
  if (!typingArcadeRoundActive || typingArcadePaused) {
    return;
  }

  const now = Date.now();
  for (const targetState of [...typingArcadeTargets]) {
    if (targetState.status !== 'active') {
      continue;
    }

    const elapsed = now - targetState.startedAt;
    const progress = Math.min(1, elapsed / targetState.durationMs);
    const maxTop = Math.max(0, typingArcadeTargetLayer.clientHeight - targetState.element.offsetHeight);
    targetState.element.style.top = `${maxTop * progress}px`;
    if (targetState === typingArcadeCurrentTarget) {
      typingArcadeTime.textContent = `${Math.ceil(Math.max(0, targetState.durationMs - elapsed) / 1000)}s`;
    }
    if (progress >= 1) {
      handleTypingArcadeMiss(targetState);
      if (!typingArcadeRoundActive) {
        break;
      }
    }
  }

  if (typingArcadeRoundActive) {
    typingArcadeFrame = window.requestAnimationFrame(animateTypingArcadeRound);
  }
}

const typingFingerByKey = {
  q: 'left-pinky', a: 'left-pinky', z: 'left-pinky',
  w: 'left-ring', s: 'left-ring', x: 'left-ring',
  e: 'left-middle', d: 'left-middle', c: 'left-middle',
  r: 'left-index', f: 'left-index', v: 'left-index',
  t: 'left-index', g: 'left-index', b: 'left-index',
  y: 'right-index', h: 'right-index', n: 'right-index',
  u: 'right-index', j: 'right-index', m: 'right-index',
  i: 'right-middle', k: 'right-middle',
  o: 'right-ring', l: 'right-ring',
  p: 'right-pinky',
};

const typingFingerNames = {
  'left-pinky': 'ngón út trái',
  'left-ring': 'ngón áp út trái',
  'left-middle': 'ngón giữa trái',
  'left-index': 'ngón trỏ trái',
  'right-index': 'ngón trỏ phải',
  'right-middle': 'ngón giữa phải',
  'right-ring': 'ngón áp út phải',
  'right-pinky': 'ngón út phải',
  thumb: 'ngón cái',
};

function renderTypingKeyboard(nextCharacter = '') {
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const fragment = document.createDocumentFragment();
  const activeKey = nextCharacter.toLowerCase();

  rows.forEach((row) => {
    const rowElement = document.createElement('div');
    rowElement.className = 'typing-key-row';
    [...row].forEach((character) => {
      const key = document.createElement('span');
      key.className = `typing-key finger-${typingFingerByKey[character]}`;
      key.textContent = character;
      key.classList.toggle('active', character === activeKey);
      rowElement.appendChild(key);
    });
    fragment.appendChild(rowElement);
  });

  const spaceRow = document.createElement('div');
  spaceRow.className = 'typing-key-row';
  const spaceKey = document.createElement('span');
  spaceKey.className = 'typing-key typing-key-space finger-thumb';
  spaceKey.textContent = 'space';
  spaceKey.classList.toggle('active', activeKey === ' ');
  spaceRow.appendChild(spaceKey);
  fragment.appendChild(spaceRow);
  typingArcadeKeyboard.replaceChildren(fragment);

  if (!nextCharacter) {
    typingArcadeFingerHint.textContent = 'Đặt tay lên hàng phím cơ sở: ASDF – JKL;';
    return;
  }

  const finger = typingFingerByKey[activeKey] || (activeKey === ' ' ? 'thumb' : null);
  typingArcadeFingerHint.textContent = finger
    ? `Phím tiếp theo: ${nextCharacter.toUpperCase()} • dùng ${typingFingerNames[finger]}`
    : `Phím tiếp theo: ${nextCharacter.toUpperCase()}`;
}

function updateTypingArcadeProgress() {
  const targetWord = typingArcadeCurrentTarget?.entry.word || '';
  const typedWord = typingArcadeInput.value;
  const letters = [...(typingArcadeCurrentTarget?.element.querySelectorAll('.typing-arcade-target-letter') || [])];
  letters.forEach((letter, index) => {
    letter.classList.toggle('done', index < typedWord.length && targetWord[index]?.toLowerCase() === typedWord[index]?.toLowerCase());
    letter.classList.toggle('next', index === typedWord.length);
    letter.classList.toggle('error', index < typedWord.length && targetWord[index]?.toLowerCase() !== typedWord[index]?.toLowerCase());
  });
  renderTypingKeyboard(targetWord[typedWord.length] || '');
}

function updateTypingArcadeHud() {
  typingArcadeScore.textContent = String(testGameXpCount);
  typingArcadeLives.textContent = '❤️'.repeat(testGameHeartsLeft) || '—';
  typingArcadeStreak.textContent = String(testGameStreakCount);
  typingArcadeSpeed.textContent = `x${typingArcadeSpeedMultiplier.toFixed(1)}`;
  const activeCount = typingArcadeTargets.filter((target) => target.status === 'active').length;
  typingArcadeLevel.textContent = `Đợt ${typingArcadeWaveNumber} • ${activeCount} từ rơi`;
  const progress = testQueue.length ? (typingArcadeResolvedWordCount / testQueue.length) * 100 : 0;
  typingArcadeProgressFill.style.width = `${progress}%`;
}

function createTypingArcadeTarget(entry, index, count) {
  const target = document.createElement('div');
  target.className = 'typing-arcade-target';
  target.setAttribute('role', 'button');
  target.setAttribute('tabindex', '0');
  target.setAttribute('aria-label', `Chọn mục tiêu ${entry.word}`);
  const word = document.createElement('strong');
  word.className = 'typing-arcade-target-word';
  [...entry.word].forEach((character) => {
    const letter = document.createElement('span');
    letter.className = 'typing-arcade-target-letter';
    letter.textContent = character;
    word.appendChild(letter);
  });
  target.appendChild(word);
  const left = count === 1 ? 50 : 10 + (index / (count - 1)) * 80;
  target.style.left = `${left}%`;
  return target;
}

function selectTypingArcadeTarget(targetState) {
  if (!targetState || targetState.status !== 'active') {
    return;
  }

  typingArcadeCurrentTarget?.element.classList.remove('selected');
  typingArcadeCurrentTarget = targetState;
  targetState.element.classList.add('selected');
  typingArcadeMeaning.textContent = getMeaningDisplayValue(targetState.entry, getCurrentMeaningLanguage()) || 'Chưa có nghĩa cho từ này';
  typingArcadeInput.value = '';
  typingArcadeMessage.textContent = `Đang nhắm: ${targetState.entry.word} — gõ để bắn!`;
  typingArcadeMessage.classList.remove('typing-error');
  const remainingMs = targetState.durationMs - (Date.now() - targetState.startedAt);
  typingArcadeTime.textContent = `${Math.ceil(Math.max(0, remainingMs) / 1000)}s`;
  updateTypingArcadeProgress();
  if (!typingArcadePaused) {
    typingArcadeInput.focus({ preventScroll: true });
  }
}

function startTypingArcadeWave() {
  typingArcadeTransitionTimer = null;
  if (!typingArcade || testGameHeartsLeft <= 0) {
    finishTypingArcadeGame();
    return;
  }

  const entries = testQueue.slice(typingArcadeQueueIndex, typingArcadeQueueIndex + typingArcadeCurrentWaveTargetCount);
  if (!entries.length) {
    finishTypingArcadeGame();
    return;
  }

  typingArcadeWaveNumber += 1;
  typingArcadeQueueIndex += entries.length;
  typingArcadeRoundActive = true;
  typingArcadePauseButton.disabled = false;
  setTypingArcadePaused(false);
  const now = Date.now();
  const durationMs = Math.max(
    TYPING_ARCADE_MIN_ROUND_MS,
    TYPING_ARCADE_BASE_ROUND_MS / typingArcadeSpeedMultiplier,
  );
  typingArcadeTargetLayer.replaceChildren();
  typingArcadeTargets = entries.map((entry, index) => {
    const element = createTypingArcadeTarget(entry, index, entries.length);
    const initialProgress = entries.length > 1 ? (index / entries.length) * 0.22 : 0;
    const targetState = {
      entry,
      element,
      durationMs,
      startedAt: now - initialProgress * durationMs,
      status: 'active',
    };
    element.addEventListener('click', () => selectTypingArcadeTarget(targetState));
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectTypingArcadeTarget(targetState);
      }
    });
    typingArcadeTargetLayer.appendChild(element);
    return targetState;
  });
  typingArcadeInput.value = '';
  typingArcadeInput.disabled = false;
  typingArcadeLaser.classList.remove('fired');
  selectTypingArcadeTarget(typingArcadeTargets[0]);
  updateTypingArcadeHud();
  typingArcadeFrame = window.requestAnimationFrame(animateTypingArcadeRound);
}

function handleTypingArcadeInput() {
  if (!typingArcadeRoundActive || typingArcadePaused || !typingArcadeCurrentTarget) {
    return;
  }
  updateTypingArcadeProgress();
  const typedWord = normalizeText(typingArcadeInput.value);
  const targetWord = normalizeText(typingArcadeCurrentTarget.entry.word);
  if (typedWord === targetWord) {
    handleTypingArcadeHit(typingArcadeCurrentTarget);
  } else {
    const isPrefix = targetWord.startsWith(typedWord);
    typingArcadeMessage.textContent = isPrefix ? 'Đúng hướng rồi, tiếp tục gõ!' : 'Sai một vài phím — dùng Backspace để sửa.';
    typingArcadeMessage.classList.toggle('typing-error', !isPrefix);
  }
}

function finishTypingArcadeGame() {
  typingArcadeRoundActive = false;
  typingArcadeCurrentTarget = null;
  if (typingArcadeFrame !== null) {
    window.cancelAnimationFrame(typingArcadeFrame);
    typingArcadeFrame = null;
  }
  typingArcadeInput.disabled = true;
  typingArcadePauseButton.disabled = true;
  updateTypingArcadeHud();
  typingArcadeMessage.textContent = testGameHeartsLeft <= 0
    ? '💥 Hết mạng! Trò chơi kết thúc.'
    : '🏆 Hoàn thành tất cả từ vựng!';
  typingArcadeTransitionTimer = window.setTimeout(showTestSummary, 650);
}

function finishTypingArcadeWave() {
  if (typingArcadeTargets.some((target) => target.status === 'active')) {
    return;
  }

  typingArcadeRoundActive = false;
  if (typingArcadeFrame !== null) {
    window.cancelAnimationFrame(typingArcadeFrame);
    typingArcadeFrame = null;
  }
  typingArcadeCurrentTarget = null;
  typingArcadeInput.disabled = true;
  typingArcadePauseButton.disabled = true;
  updateTypingArcadeHud();
  if (testGameHeartsLeft <= 0 || typingArcadeQueueIndex >= testQueue.length) {
    finishTypingArcadeGame();
    return;
  }

  typingArcadeMessage.textContent = `🚀 Đợt ${typingArcadeWaveNumber} hoàn thành! Chuẩn bị đợt tiếp theo...`;
  if (typingArcadeAutoIncrease) {
    typingArcadeCurrentWaveTargetCount = Math.min(
      TYPING_ARCADE_MAX_TARGETS,
      typingArcadeCurrentWaveTargetCount + 1,
    );
  }
  typingArcadeTransitionTimer = window.setTimeout(startTypingArcadeWave, 650);
}

function increaseTypingArcadeSpeed() {
  const nextSpeed = Math.min(
    TYPING_ARCADE_MAX_SPEED,
    Number((typingArcadeSpeedMultiplier + TYPING_ARCADE_SPEED_STEP).toFixed(1)),
  );
  if (nextSpeed === typingArcadeSpeedMultiplier) {
    return;
  }

  const now = Date.now();
  typingArcadeTargets.forEach((target) => {
    if (target.status !== 'active') {
      return;
    }
    const progress = Math.min(1, (now - target.startedAt) / target.durationMs);
    target.durationMs = Math.max(TYPING_ARCADE_MIN_ROUND_MS, TYPING_ARCADE_BASE_ROUND_MS / nextSpeed);
    target.startedAt = now - progress * target.durationMs;
  });
  typingArcadeSpeedMultiplier = nextSpeed;
}

function handleTypingArcadeHit(targetState) {
  if (!typingArcadeRoundActive || !targetState || targetState.status !== 'active') {
    return;
  }

  targetState.status = 'hit';
  targetState.element.classList.add('hit');
  typingArcadeResolvedWordCount += 1;
  testScore += 1;
  testGameStreakCount += 1;
  testGameMaxStreak = Math.max(testGameMaxStreak, testGameStreakCount);
  const earnedXp = 10 + Math.min(testGameStreakCount - 1, 5) * 2;
  testGameXpCount += earnedXp;
  increaseTypingArcadeSpeed();
  updateTypingArcadeHud();
  typingArcadeMessage.textContent = `🎯 Bắn trúng ${targetState.entry.word}! +${earnedXp} XP • Tốc độ x${typingArcadeSpeedMultiplier.toFixed(1)}`;
  typingArcadeMessage.classList.remove('typing-error');
  const targetX = targetState.element.style.left || '50%';
  typingArcadeLaser.style.setProperty('--arcade-x', targetX);
  const ship = document.querySelector('.typing-arcade-ship');
  if (ship) ship.style.left = targetX;
  typingArcadeLaser.classList.remove('fired');
  void typingArcadeLaser.offsetWidth;
  typingArcadeLaser.classList.add('fired');
  playCorrectSound();

  const nextTarget = typingArcadeTargets.find((target) => target.status === 'active');
  if (nextTarget) {
    selectTypingArcadeTarget(nextTarget);
  } else {
    finishTypingArcadeWave();
  }
}

function handleTypingArcadeMiss(targetState) {
  if (!typingArcadeRoundActive || !targetState || targetState.status !== 'active') {
    return;
  }
  targetState.status = 'missed';
  targetState.element.classList.add('missed');
  typingArcadeResolvedWordCount += 1;
  testWrong += 1;
  testGameHeartsLeft = Math.max(0, testGameHeartsLeft - 1);
  testGameStreakCount = 0;
  typingArcadeMessage.textContent = `💥 ${targetState.entry.word} đã chạm vạch!`;
  typingArcadeMessage.classList.add('typing-error');
  updateTypingArcadeHud();
  playWrongSound();

  if (testGameHeartsLeft <= 0) {
    finishTypingArcadeGame();
    return;
  }
  if (targetState === typingArcadeCurrentTarget) {
    const nextTarget = typingArcadeTargets.find((target) => target.status === 'active');
    if (nextTarget) {
      selectTypingArcadeTarget(nextTarget);
    } else {
      typingArcadeInput.value = '';
      finishTypingArcadeWave();
    }
  } else if (!typingArcadeTargets.some((target) => target.status === 'active')) {
    finishTypingArcadeWave();
  }
}

function stopVoiceRecognition() {
  if (testRecognition) {
    try {
      // First try to abort (most forceful)
      testRecognition.abort();
    } catch (error1) {
      try {
        // If abort fails, try stop
        testRecognition.stop();
      } catch (error2) {
        console.warn('Failed to stop/abort recognition', error2);
      }
    }
    
    // Clear all event handlers to prevent memory leaks
    try {
      testRecognition.onstart = null;
      testRecognition.onresult = null;
      testRecognition.onerror = null;
      testRecognition.onend = null;
    } catch (error) {
      console.warn('Failed to clear recognition handlers', error);
    }
  }
  testRecognition = null;
}

function prepareSpeechSession() {
  activeSpeechSessionToken += 1;
  const token = activeSpeechSessionToken;
  cleanupSpeechSession({ preservePending: false });
  return token;
}

function finalizeSpeechResult() {
  speechStateMachine.finishResult();
  updateSpeechButtonState();
  logSpeechEvent('result-finalized');
}

// Use Web Speech Synthesis to read the target word or example sentence.
function speakText(text, rate = currentPlaybackRate) {
  if (!('speechSynthesis' in window)) {
    return false;
  }

  const effectiveRate = Number(rate) > 0 ? Number(rate) : currentPlaybackRate;

  const sessionToken = prepareSpeechSession();
  const synth = window.speechSynthesis;
  const playbackResult = speechStateMachine.beginPlayback();
  if (!playbackResult.allowed) {
    logSpeechEvent('playback-blocked', { reason: playbackResult.reason });
    return false;
  }

  updateSpeechButtonState();
  logSpeechEvent('playback-started', { text, rate: effectiveRate });
  synth.cancel();
  const utterance = createSpeechUtterance(text, getCurrentLanguage(), { rate: effectiveRate, pitch: 1 });
  utterance.onstart = () => {
    testMessage.textContent = 'Đang phát âm...';
    onSpeakingStart(text);
    logSpeechEvent('utterance-started', { sessionToken });
  };
  utterance.onerror = () => {
    testMessage.textContent = 'Không thể phát âm nội dung này lúc này.';
    if (sessionToken === activeSpeechSessionToken) {
      speechStateMachine.endPlayback();
      onSpeakingEnd();
      updateSpeechButtonState();
      logSpeechEvent('utterance-error', { sessionToken });
    }
  };
  utterance.onend = () => {
    if (sessionToken !== activeSpeechSessionToken) {
      return;
    }
    speechStateMachine.endPlayback();
    if (pendingRecordingAfterPlayback) {
      pendingRecordingAfterPlayback = false;
      processTestRecording();
    }
    if (selectedTestMode === 'speaking') {
      testMessage.textContent = 'Sẵn sàng.';
    }
    onSpeakingEnd();
    updateSpeechButtonState();
    logSpeechEvent('utterance-ended', { sessionToken });
  };
  synth.speak(utterance);
  return true;
}

function speakSpeakingPrompt(entry) {
  if (!('speechSynthesis' in window)) {
    testMessage.textContent = 'Trình duyệt không hỗ trợ Speech Synthesis.';
    return;
  }

  const promptText = getSpeakingPromptText(selectedSpeakingMode, entry);
  if (!promptText) {
    return;
  }

  const sessionToken = prepareSpeechSession();
  const synth = window.speechSynthesis;
  const playbackResult = speechStateMachine.beginPlayback();
  if (!playbackResult.allowed) {
    logSpeechEvent('playback-blocked', { reason: playbackResult.reason });
    return;
  }

  updateSpeechButtonState();
  logSpeechEvent('playback-started', { promptText, sessionToken, rate: currentPlaybackRate });
  synth.cancel();
  const utterance = createSpeechUtterance(promptText, getCurrentLanguage(), { rate: currentPlaybackRate, pitch: 1 });
  utterance.onstart = () => {
    testMessage.textContent = 'Đang phát âm...';
    onSpeakingStart(promptText);
    logSpeechEvent('utterance-started', { sessionToken });
  };
  utterance.onerror = () => {
    testMessage.textContent = 'Không thể phát âm yêu cầu này lúc này.';
    if (sessionToken === activeSpeechSessionToken) {
      speechStateMachine.endPlayback();
      onSpeakingEnd();
      updateSpeechButtonState();
      logSpeechEvent('utterance-error', { sessionToken });
    }
  };
  utterance.onend = () => {
    if (sessionToken !== activeSpeechSessionToken) {
      return;
    }
    speechStateMachine.endPlayback();
    if (pendingRecordingAfterPlayback) {
      pendingRecordingAfterPlayback = false;
      processTestRecording();
    }
    testMessage.textContent = 'Sẵn sàng.';
    onSpeakingEnd();
    updateSpeechButtonState();
    logSpeechEvent('utterance-ended', { sessionToken });
  };
  synth.speak(utterance);
}

function updateTestProgress() {
  const totalQuestions = Math.max(testQueue.length, 1);
  const currentEntry = testQueue[currentTestIndex];
  const totalGroups = Math.max(new Set(testQueue.map((entry) => entry.groupIndex ?? 0)).size, 1);
  const groupIndex = currentEntry?.groupIndex ?? 0;
  const groupSize = currentEntry?.groupSize || 1;
  const groupPosition = currentEntry?.groupPosition || 1;

  testCounter.textContent = `${currentTestIndex + 1} / ${totalQuestions}`;
  testProgressDetail.textContent = totalGroups > 1
    ? `Nhóm ${groupIndex + 1}/${totalGroups} • câu ${groupPosition}/${groupSize}`
    : 'Sẵn sàng • tiến độ đang được lưu';
  const progressPercent = Math.round(((currentTestIndex + 1) / totalQuestions) * 100);
  testProgress.style.width = `${progressPercent}%`;
}

function renderTestGameChoices(currentEntry) {
  if (!testGameChoices) {
    return;
  }

  const choices = buildQuizChoices(vocabulary, currentEntry, 4);
  testGameChoices.innerHTML = '';

  choices.forEach((choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'test-choice-button';
    button.dataset.word = choice.word || '';
    button.textContent = getMeaningDisplayValue(choice, getCurrentMeaningLanguage()) || choice.word || 'Không xác định';
    testGameChoices.appendChild(button);
  });
}

function handleTestGameChoice(button) {
  if (!button || selectedTestMode !== 'game' || gameInputMode !== 'choice' || isTestTransitioning) {
    return;
  }
  cancelTestGameTimer();

  const entry = testQueue[currentTestIndex];
  if (!entry) {
    return;
  }

  const correct = normalizeText(button.dataset.word) === normalizeText(entry.word);
  const buttons = [...testGameChoices.querySelectorAll('.test-choice-button')];
  buttons.forEach((choiceButton) => {
    choiceButton.disabled = true;
    if (normalizeText(choiceButton.dataset.word) === normalizeText(entry.word)) {
      choiceButton.classList.add('correct-choice');
    }
  });

  if (correct) {
    testScore += 1;
    testGameStreakCount += 1;
    testGameMaxStreak = Math.max(testGameMaxStreak, testGameStreakCount);
    testGameXpCount += 10 + Math.min(testGameStreakCount - 1, 5) * 2;
    testMessage.textContent = `✅ Chính xác! Chuỗi ${testGameStreakCount} • +${10 + Math.min(testGameStreakCount - 1, 5) * 2} XP`;
    button.classList.add('correct-choice');
    playCorrectSound();
  } else {
    testWrong += 1;
    testGameHeartsLeft = Math.max(0, testGameHeartsLeft - 1);
    testGameStreakCount = 0;
    testMessage.textContent = `❌ Chưa đúng. Đáp án: ${entry.word}`;
    button.classList.add('wrong-choice');
    playWrongSound();
  }

  testGameHearts.textContent = '❤️'.repeat(testGameHeartsLeft);
  testGameStreak.textContent = String(testGameStreakCount);
  testGameXp.textContent = String(testGameXpCount);

  if (testGameHeartsLeft === 0) {
    testTimeout(showTestSummary, 900);
  } else {
    testTimeout(proceedToNextTestQuestion, 900);
  }
}

function processTestGameTypingSubmission() {
  const entry = testQueue[currentTestIndex];
  if (!entry || !sessionActive || isTestTransitioning || testAnswer.disabled) {
    return;
  }

  const answer = normalizeText(testAnswer.value);
  if (!answer) {
    testMessage.textContent = 'Nhập đáp án trước khi kiểm tra.';
    testAnswer.focus();
    return;
  }

  if (answer === normalizeText(entry.word)) {
    cancelTestGameTimer();
    testScore += 1;
    testGameStreakCount += 1;
    testGameMaxStreak = Math.max(testGameMaxStreak, testGameStreakCount);
    const earnedXp = 10 + Math.min(testGameStreakCount - 1, 5) * 2;
    testGameXpCount += earnedXp;
    testGameHearts.textContent = '❤️'.repeat(testGameHeartsLeft);
    testGameStreak.textContent = String(testGameStreakCount);
    testGameXp.textContent = String(testGameXpCount);
    testMessage.textContent = `✅ Chính xác! Chuỗi ${testGameStreakCount} • +${earnedXp} XP`;
    testAnswer.disabled = true;
    testSubmit.disabled = true;
    playCorrectSound();
    testTimeout(proceedToNextTestQuestion, 900);
    return;
  }

  testWrong += 1;
  testGameHeartsLeft = Math.max(0, testGameHeartsLeft - 1);
  testGameStreakCount = 0;
  testGameHearts.textContent = '❤️'.repeat(testGameHeartsLeft);
  testGameStreak.textContent = String(testGameStreakCount);
  testMessage.textContent = testGameHeartsLeft > 0
    ? '❌ Chưa đúng, thử lại nhé!'
    : `❌ Hết mạng. Đáp án đúng: ${entry.word}`;
  testAnswer.value = '';
  playWrongSound();

  if (testGameHeartsLeft === 0) {
    cancelTestGameTimer();
    testAnswer.disabled = true;
    testSubmit.disabled = true;
    testTimeout(showTestSummary, 1200);
  } else {
    testAnswer.focus();
  }
}

function handleTestGameTimeout() {
  if (selectedTestMode !== 'game' || isTestTransitioning) {
    return;
  }

  const entry = testQueue[currentTestIndex];
  if (!entry) {
    return;
  }

  testWrong += 1;
  testGameHeartsLeft = Math.max(0, testGameHeartsLeft - 1);
  testGameStreakCount = 0;

  if (gameInputMode === 'typing') {
    testAnswer.disabled = true;
    testSubmit.disabled = true;
    testMessage.textContent = `⏱️ Hết giờ. Đáp án: ${entry.word}`;
  } else {
    const buttons = [...testGameChoices.querySelectorAll('.test-choice-button')];
    buttons.forEach((choiceButton) => {
      choiceButton.disabled = true;
      if (normalizeText(choiceButton.dataset.word) === normalizeText(entry.word)) {
        choiceButton.classList.add('correct-choice');
      }
    });
    testMessage.textContent = `⏱️ Hết giờ. Đáp án: ${entry.word}`;
  }

  testGameHearts.textContent = '❤️'.repeat(testGameHeartsLeft);
  testGameStreak.textContent = String(testGameStreakCount);
  playWrongSound();

  if (testGameHeartsLeft === 0) {
    testTimeout(showTestSummary, 900);
  } else {
    testTimeout(proceedToNextTestQuestion, 900);
  }
}

function showTestSummary() {
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  cleanupSpeechSession({ preservePending: false });
  isTestTransitioning = false;
  const totalChecks = testScore + testWrong;
  const accuracy = totalChecks ? Math.round((testScore / totalChecks) * 100) : 0;
  const summaryStats = speakingTestFlow.getSummaryStats();
  testSummary.classList.remove('hidden');
  summaryScore.textContent = selectedTestMode === 'game'
    ? `⭐ XP: ${testGameXpCount} | 🔥 Chuỗi cao nhất: ${testGameMaxStreak}`
    : `Correct: ${testScore} | Wrong: ${testWrong}`;
  summaryBreakdown.textContent = selectedTestMode === 'game'
    ? `Đúng: ${testScore} | Sai: ${testWrong} | Độ chính xác: ${accuracy}%`
    : `Accuracy: ${accuracy}% | Skipped: ${summaryStats.skipped}`;
  testSubmit.classList.add('hidden');
  testNext.classList.add('hidden');
  testAnswerWrapper.classList.add('hidden');
  testAnswer.classList.add('hidden');
  testRecord.classList.add('hidden');
  testListen.classList.add('hidden');
  testGameHud?.classList.add('hidden');
  testGameChoices?.classList.add('hidden');
  typingArcade?.classList.add('hidden');
  testMessage.textContent = 'Hoàn tất bài test.';
  sessionActive = false;
}

function updateTestDisplay() {
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  cleanupSpeechSession({ preservePending: false });
  isTestTransitioning = false;
  const currentEntry = testQueue[currentTestIndex];
  if (!currentEntry) {
    return;
  }
  const isTypingArcade = selectedTestMode === 'game' && gameInputMode === 'arcade';
  testSessionHeader.classList.toggle('hidden', isTypingArcade);
  testCard.classList.toggle('hidden', isTypingArcade);
  typingArcade.classList.toggle('hidden', !isTypingArcade);

  if (isTypingArcade) {
    testGameHud?.classList.add('hidden');
    testGameChoices?.classList.add('hidden');
    testAnswerWrapper.classList.add('hidden');
    startTypingArcadeWave();
    updateTestProgress();
    return;
  }

  if (selectedTestMode === 'game') {
    testSessionHeader.classList.remove('hidden');
    testCard.classList.remove('hidden');
    testModeLabel.textContent = 'Mode: Vocabulary Game';
    testStageLabel.textContent = gameInputMode === 'typing' ? '⌨️ Game • Gõ từ' : '🧩 Game • Chọn nghĩa';
    testMeaning.textContent = gameInputMode === 'typing'
      ? 'Gõ từ tiếng Anh tương ứng với nghĩa này'
      : 'Chọn nghĩa đúng cho từ bên dưới';
    testPromptLabel.textContent = gameInputMode === 'typing' ? 'Nghĩa gợi ý' : 'Từ cần nhớ';
    testExample.textContent = gameInputMode === 'typing'
      ? getMeaningDisplayValue(currentEntry, getCurrentMeaningLanguage()) || 'Chưa có nghĩa cho từ này'
      : currentEntry.word;
    testAnswerWrapper.classList.toggle('hidden', gameInputMode !== 'typing');
    testAnswer.classList.toggle('hidden', gameInputMode !== 'typing');
    testAnswer.disabled = false;
    testAnswer.removeAttribute('aria-disabled');
    testInputLabel.textContent = 'Gõ từ tiếng Anh';
    testAnswer.placeholder = 'Nhập đáp án...';
    testAnswer.value = '';
    testRecord.classList.add('hidden');
    testListen.classList.add('hidden');
    testSubmit.classList.toggle('hidden', gameInputMode !== 'typing');
    testSubmit.textContent = 'Kiểm tra';
    testSubmit.disabled = false;
    testNext.classList.add('hidden');
    testRetry?.classList.add('hidden');
    testSkip?.classList.add('hidden');
    testGameHud?.classList.remove('hidden');
    testGameChoices?.classList.toggle('hidden', gameInputMode !== 'choice');
    testGameHearts.textContent = '❤️'.repeat(testGameHeartsLeft);
    testGameStreak.textContent = String(testGameStreakCount);
    testGameXp.textContent = String(testGameXpCount);
    testMessage.textContent = testGameHeartsLeft > 0
      ? (gameInputMode === 'typing' ? 'Nhập từ rồi nhấn Enter hoặc Kiểm tra.' : 'Chọn một đáp án!')
      : 'Bạn đã hết mạng.';
    if (gameInputMode === 'choice') {
      renderTestGameChoices(currentEntry);
    } else {
      testGameChoices.innerHTML = '';
      testTimeout(() => testAnswer.focus(), 120);
    }
    startTestGameTimer();
  } else if (selectedTestMode === 'speaking') {
    testGameHud?.classList.add('hidden');
    testGameChoices?.classList.add('hidden');
    testAnswerWrapper.classList.add('hidden');
    selectedSpeakingMode = normalizeSpeakingMode(speakingModeSelect?.value || selectedSpeakingMode);
    const promptText = getSpeakingPromptText(selectedSpeakingMode, currentEntry);
    testModeLabel.textContent = 'Mode: Speaking Test';
    testStageLabel.textContent = 'Pronunciation';
    testPromptLabel.textContent = 'Prompt';
    testMeaning.textContent = getSpeakingInstruction(selectedSpeakingMode);
    testExample.textContent = `${getSpeakingPromptLabel(selectedSpeakingMode)}: ${getSpeakingPromptText(selectedSpeakingMode, currentEntry)}`;
    testInputLabel.textContent = 'Phản hồi';
    testAnswer.classList.add('hidden');
    testAnswer.disabled = false;
    testAnswer.value = '';
    testRecord.classList.remove('hidden');
    testListen.classList.remove('hidden');
    testSubmit.classList.add('hidden');
    testNext.classList.add('hidden');
    testRetry?.classList.add('hidden');
    testSkip?.classList.add('hidden');
    testListen.disabled = false;
    testRecord.disabled = false;
    testSubmit.disabled = false;

    if (!isSpeechRecognitionSupported()) {
      testRecord.disabled = true;
      testMessage.textContent = getSpeechRecognitionUnsupportedMessage();
    } else {
      testMessage.textContent = `Nhấn 🔊 Listen để nghe ${selectedSpeakingMode === 'example' ? 'câu ví dụ' : 'từ'} rồi bấm 🎤 Record để ghi âm.`;
    }

    resetPronunciationForQuestion(promptText);
    showPronunciationGuide(promptText);
    speakSpeakingPrompt(currentEntry);
  } else {
    testGameHud?.classList.add('hidden');
    testGameChoices?.classList.add('hidden');
    testAnswerWrapper.classList.remove('hidden');
    selectedDictationMode = normalizeDictationMode(dictationModeSelect?.value || selectedDictationMode);
    testModeLabel.textContent = 'Mode: Dictation Test';
    testStageLabel.textContent = selectedDictationMode === 'example' ? 'Stage: Example' : 'Stage: Word';
    testPromptLabel.textContent = 'Prompt';
    testMeaning.textContent = getDictationInstruction(selectedDictationMode);
    testExample.textContent = `${getDictationPromptLabel(selectedDictationMode)}: ${getDictationPromptText(selectedDictationMode, currentEntry)}`;
    testInputLabel.textContent = selectedDictationMode === 'example' ? 'Nhập câu ví dụ' : 'Nhập từ';
    testAnswer.classList.remove('hidden');
    testAnswer.disabled = false;
    testAnswer.removeAttribute('aria-disabled');
    testAnswer.value = '';
    testRecord.classList.add('hidden');
    testSubmit.classList.remove('hidden');
    testSubmit.disabled = false;
    testNext.classList.add('hidden');
    testListen.classList.remove('hidden');
    testListen.disabled = false;
    testMessage.textContent = selectedDictationMode === 'example' ? 'Bấm 🔊 Listen để nghe câu ví dụ.' : 'Bấm 🔊 Listen để nghe từ.';

    dictationWrongAttempts = 0;
    resetForDictationMode();
    if (selectedDictationMode === 'example') {
      speakText(currentEntry.example, currentPlaybackRate);
    } else {
      speakText(currentEntry.word, currentPlaybackRate);
    }
    testTimeout(() => testAnswer.focus(), 120);
  }

  updateTestProgress();
}

function resetLearnSession() {
  clearLearnSpellingAnimation();
  learnQueue = [];
  currentLearnIndex = 0;
  isHiddenWord = false;
  learnAnswer.value = '';
  learnMessage.textContent = '';
  setLearnSessionVisibility(false);
}

function resetTestSession() {
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  
  // Fully cleanup speech recognition
  stopVoiceRecognition();
  cleanupSpeechSession({ preservePending: false });
  
  isTestTransitioning = false;
  testQueue = [];
  currentTestIndex = 0;
  testScore = 0;
  testWrong = 0;
  dictationWrongAttempts = 0;
  dictationStage = 'word';
  testGameHeartsLeft = 3;
  testGameStreakCount = 0;
  testGameXpCount = 0;
  testGameMaxStreak = 0;
  typingArcadeSpeedMultiplier = 1;
  typingArcadeWaveNumber = 0;
  typingArcadeQueueIndex = 0;
  typingArcadeResolvedWordCount = 0;
  typingArcadeStartTargetCount = Number(typingArcadeStartCountSelect?.value) || 2;
  typingArcadeCurrentWaveTargetCount = typingArcadeStartTargetCount;
  typingArcadeAutoIncrease = Boolean(typingArcadeAutoIncreaseCheckbox?.checked);
  testGameSecondsLeft = 30;
  if (testGameTime) {
    testGameTime.textContent = '30s';
    testGameTime.classList.remove('timer-warning');
  }
  testGameHud?.classList.add('hidden');
  testGameChoices?.classList.add('hidden');
  typingArcade.classList.add('hidden');
  testAnswer.value = '';
  gameFormatChoice.disabled = false;
  gameFormatTyping.disabled = false;
  gameFormatArcade.disabled = false;
  testMessage.textContent = '';
  testGameHeartsLeft = 3;
  testGameStreakCount = 0;
  testGameXpCount = 0;
  testGameMaxStreak = 0;
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
  testNext.classList.add('hidden');
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
  testSubmit.classList.remove('hidden');
  testSummary.classList.add('hidden');
  testAnswer.classList.remove('hidden');
  testAnswer.disabled = false;
  testRecord.classList.remove('hidden');
  testListen.classList.remove('hidden');
  testMeaning.textContent = '';
  testExample.textContent = '';
  testInputLabel.textContent = 'Gõ từ';
  testModeLabel.textContent = '';
  testStageLabel.textContent = '';
  setTestSessionVisibility(false);
  sessionActive = false;
}

function moveToNextLearnWord() {
  if (currentLearnIndex + 1 >= learnQueue.length) {
    learnMessage.textContent = 'Hoàn tất buổi luyện viết. Chúc mừng!';
    setTimeout(resetLearnSession, 1200);
    return;
  }
  currentLearnIndex += 1;
  learnAnswer.value = '';
  learnMessage.textContent = '';
  isHiddenWord = false;
  updateLearnDisplay();
  speakLearnWord(learnQueue[currentLearnIndex]);
  learnAnswer.focus();
}

async function processLearnCheck() {
  const answer = learnAnswer.value;
  if (!answer.trim()) {
    learnMessage.textContent = 'Vui lòng nhập từ để kiểm tra.';
    return;
  }

  const entry = learnQueue[currentLearnIndex];
  const correct = isLearnAnswerCorrect(answer, entry);
  const updateFields = { writeCount: entry.writeCount + 1 };

  if (correct) {
    updateFields.correct = entry.correct + 1;
    await updateVocabularyEntry(entry.word, updateFields);
    learnMessage.textContent = 'Chính xác! Tiếp tục nào.';
    moveToNextLearnWord();
  } else {
    updateFields.wrong = entry.wrong + 1;
    await updateVocabularyEntry(entry.word, updateFields);
    learnMessage.textContent = `Sai rồi. Đáp án: ${entry.word}`;
    displayWord.textContent = entry.word;
    learnNextState();
  }

  renderWordList();
}

function learnNextState() {
  learnAnswer.value = '';
  testTimeout(() => {
    learnAnswer.focus();
  }, 50);
}

async function processLearnKnown() {
  const entry = learnQueue[currentLearnIndex];
  await updateVocabularyEntry(entry.word, { learned: true });
  renderWordList();
  moveToNextLearnWord();
}

function processLearnToggle() {
  isHiddenWord = toggleWordVisibility(isHiddenWord);
  updateLearnDisplay();
}

function replayLearnWord() {
  const currentEntry = learnQueue[currentLearnIndex];
  if (!currentEntry) {
    return;
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  clearLearnSpellingAnimation();
  renderLearnWordDisplay(currentEntry, -1);
  speakLearnWord(currentEntry);
}

function handleSpeakingTestFailure() {
  const entry = testQueue[currentTestIndex];
  if (!entry || selectedTestMode !== 'speaking') {
    return;
  }

  const questionKey = `${entry.word}:${currentTestIndex}`;
  const failureResult = speakingTestFlow.handleFailure(questionKey);
  const attempt = failureResult.attempt;

  if (failureResult.showRetryOptions) {
    testMessage.textContent = failureResult.message;
    testRecord.disabled = true;
    testListen.disabled = true;
    testRetry?.classList.remove('hidden');
    testSkip?.classList.remove('hidden');
    testNext.classList.add('hidden');
  } else {
    testMessage.textContent = failureResult.message;
    testRetry?.classList.add('hidden');
    testSkip?.classList.add('hidden');
    testRecord.disabled = false;
    testListen.disabled = false;
  }

  if (attempt > 0) {
    testMessage.textContent = `${failureResult.message} Attempt: ${attempt}/3`;
  }
}

function handleSpeakingTestSuccess() {
  const entry = testQueue[currentTestIndex];
  if (!entry || selectedTestMode !== 'speaking') {
    return;
  }

  const questionKey = `${entry.word}:${currentTestIndex}`;
  speakingTestFlow.handleSuccess(questionKey);
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
}

function handleSpeakingTestRetry() {
  const entry = testQueue[currentTestIndex];
  if (!entry || selectedTestMode !== 'speaking') {
    return;
  }

  const questionKey = `${entry.word}:${currentTestIndex}`;
  speakingTestFlow.handleRetry(questionKey);
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
  testRecord.disabled = false;
  testListen.disabled = false;
  testMessage.textContent = 'Sẵn sàng để thử lại.';
  logSpeechEvent('speaking-retry');
}

function handleSpeakingTestSkip() {
  const entry = testQueue[currentTestIndex];
  if (!entry || selectedTestMode !== 'speaking') {
    return;
  }

  const questionKey = `${entry.word}:${currentTestIndex}`;
  speakingTestFlow.skipCurrentQuestion(questionKey);
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
  testRecord.disabled = true;
  testListen.disabled = true;
  testMessage.textContent = 'Đã bỏ qua câu hỏi này.';
  
  // CRITICAL: Fully cleanup speech recognition before moving to next question
  stopVoiceRecognition();
  cleanupSpeechSession({ preservePending: false });
  
  // Small delay to ensure cleanup completes
  testTimeout(() => {
    proceedToNextTestQuestion();
  }, 50);
}

function processTestListening() {
  if (speechStateMachine.getState() !== SPEECH_STATES.IDLE) {
    logSpeechEvent('listen-blocked', { reason: 'busy' });
    return;
  }

  const entry = testQueue[currentTestIndex];
  if (!entry) {
    return;
  }

  if (selectedTestMode === 'speaking') {
    const promptText = getSpeakingPromptText(selectedSpeakingMode, entry);
    resetPronunciationForQuestion(promptText);
    showPronunciationGuide(promptText);
    speakSpeakingPrompt(entry);
    testMessage.textContent = 'Đang phát âm...';
  } else if (selectedDictationMode === 'example') {
    resetForDictationMode();
    speakText(entry.example, currentPlaybackRate);
    testMessage.textContent = 'Đã phát âm câu ví dụ.';
  } else {
    resetForDictationMode();
    speakText(entry.word, currentPlaybackRate);
    testMessage.textContent = 'Đã phát âm từ.';
  }
}

// Capture spoken input for the speaking test using Web Speech Recognition when available.
function processTestRecording() {
  const entry = testQueue[currentTestIndex];
  if (selectedTestMode !== 'speaking' || !entry) {
    return;
  }

  if (speechStateMachine.getState() === SPEECH_STATES.PLAYING_AUDIO) {
    pendingRecordingAfterPlayback = true;
    logSpeechEvent('recording-queued-after-playback');
    return;
  }

  const stateResult = speechStateMachine.beginRecording();
  if (!stateResult.allowed) {
    logSpeechEvent('recording-blocked', { reason: stateResult.reason });
    return;
  }

  const SpeechRecognition = getSpeechRecognitionConstructor();
  if (!SpeechRecognition) {
    speechStateMachine.reset();
    testMessage.textContent = getSpeechRecognitionUnsupportedMessage();
    testRecord.disabled = true;
    console.error('SpeechRecognition is not available in this browser.', window);
    return;
  }

  testMessage.textContent = 'Đang nghe...';
  testRecord.textContent = '🎤 Listening...';
  onRecordingStart();
  updateSpeechButtonState();
  logSpeechEvent('recording-started');

  // CRITICAL: Properly cleanup old recognition before creating new one
  // This prevents "dead" recognition from blocking new instances
  stopVoiceRecognition();
  speechStateMachine.clearActiveRecognition();

  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  void requestMicrophoneAccess().then(({ success, reason, error }) => {
    if (!success) {
      speechStateMachine.reset();
      testMessage.textContent = reason === 'NotAllowedError' || reason === 'PermissionDeniedError' || reason === 'not-allowed'
        ? 'Bạn cần cấp quyền Microphone để sử dụng Speaking Test.'
        : getSpeechRecognitionUnsupportedMessage();
      testRecord.textContent = '🎤 Record';
      updateSpeechButtonState();
      console.error('Microphone access request was denied or unavailable.', { reason, error });
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = getSpeechLanguageCode(getCurrentLanguage());
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      logSpeechEvent('recognition-started');
    };

    recognition.onresult = (event) => {
      // Prevent processing if this is not the active session
      if (testRecognition !== recognition) {
        logSpeechEvent('recognition-result-ignored', { reason: 'inactive-session' });
        return;
      }
      
      speechStateMachine.beginProcessing();
      updateSpeechButtonState();
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(' ');
      // Normalize BOTH expected and actual for case-insensitive comparison
      const expected = normalizeText(getSpeakingPromptText(selectedSpeakingMode, entry)).trim();
      const actual = normalizeText(transcript).trim();
      const correct = actual === expected;

      if (correct) {
        testScore += 1;
        testMessage.textContent = '✅ Chính xác.';
        onRecordingStop();
        showPronunciationResult({
          expected,
          actual,
          confidence: 0.9,
          word: entry.word,
          mode: selectedSpeakingMode,
        });
        testListen.disabled = true;
        testRecord.disabled = true;
        testSubmit.disabled = true;
        testNext.classList.remove('hidden');
        testRecord.textContent = '🎤 Record';
        handleSpeakingTestSuccess();
        void playCorrectSound();
        startSpeakingAutoNext();
      } else {
        testWrong += 1;
        testMessage.textContent = `❌ Incorrect. Đáp án đúng: ${expected}`;
        onRecordingStop();
        showPronunciationResult({
          expected,
          actual,
          confidence: 0.4,
          word: entry.word,
          mode: selectedSpeakingMode,
        });
        testNext.classList.add('hidden');
        handleSpeakingTestFailure();
        playWrongSound();
      }

      finalizeSpeechResult();
      testRecord.textContent = '🎤 Record';
    };

    recognition.onerror = (event) => {
      // Prevent processing if this is not the active session
      if (testRecognition !== recognition) {
        logSpeechEvent('recognition-error-ignored', { reason: 'inactive-session' });
        return;
      }
      
      const errorCode = event?.error || 'unknown';
      console.error('Speech recognition error', { errorCode, event });
      testMessage.textContent = getSpeechRecognitionErrorMessage(errorCode);
      onRecordingStop();
      testRecord.textContent = '🎤 Record';
      if (selectedTestMode === 'speaking') {
        handleSpeakingTestFailure();
      }
      stopVoiceRecognition();
      speechStateMachine.reset();
      updateSpeechButtonState();
    };

    recognition.onend = () => {
      // Prevent processing if this is not the active session
      if (testRecognition === recognition) {
        testRecognition = null;
      }
      onRecordingStop();
      speechStateMachine.reset();
      testRecord.textContent = '🎤 Record';
      updateSpeechButtonState();
      logSpeechEvent('recognition-ended');
    };

    speechStateMachine.setActiveRecognition(recognition);
    testRecognition = recognition;
    recognition.start();
  });
}

// Validate the user's typed response for the dictation flow and update scores.
function processTestSubmission() {
  if (selectedTestMode === 'game' && gameInputMode === 'typing') {
    processTestGameTypingSubmission();
    return;
  }

  const entry = testQueue[currentTestIndex];
  if (!entry || selectedTestMode !== 'dictation') {
    return;
  }

  // Normalize answer: trim, normalize whitespace, lowercase
  const rawAnswer = testAnswer.value;
  const answer = normalizeText(rawAnswer).trim();
  if (!answer) {
    testMessage.textContent = 'Nhập câu trả lời để kiểm tra.';
    return;
  }

  let correct = false;
  let feedback = '';

  if (selectedDictationMode === 'example') {
    const expected = normalizeText(entry.example).trim();
    correct = answer === expected;
    feedback = correct ? '✅ Chính xác.' : '❌ Sai. Hãy thử lại.';
  } else {
    const expected = normalizeText(entry.word).trim();
    correct = answer === expected;
    feedback = correct ? '✅ Chính xác.' : '❌ Sai. Hãy thử lại.';
  }

  if (correct) {
    testScore += 1;
    testMessage.textContent = feedback;
    playCorrectSound();
    testSubmit.classList.add('hidden');
    testNext.classList.add('hidden');
    testAnswer.disabled = true;
    testAnswer.setAttribute('aria-disabled', 'true');
    testSubmit.disabled = true;
    testListen.disabled = true;
    testSkip?.classList.add('hidden');
    if (selectedTestMode === 'dictation') {
      startAutoNext();
    }
  } else {
    dictationWrongAttempts += 1;
    testWrong += 1;
    const questionKey = `${entry.word}:${currentTestIndex}`;
    const failureResult = speakingTestFlow.handleFailure(questionKey);
    if (failureResult.showRetryOptions) {
      testMessage.textContent = `${feedback} ${failureResult.message}`;
      testSkip?.classList.remove('hidden');
      testSubmit.disabled = true;
      testAnswer.focus();
    } else {
      testMessage.textContent = feedback;
      testSkip?.classList.add('hidden');
      testAnswer.focus();
    }
    playWrongSound();
  }
}

function proceedToNextTestQuestion() {
  if (isTestTransitioning) {
    return;
  }

  isTestTransitioning = true;
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  
  // Fully cleanup speech recognition before moving to next
  stopVoiceRecognition();
  cleanupSpeechSession({ preservePending: false });
  
  const entry = testQueue[currentTestIndex];
  if (selectedTestMode === 'speaking' && entry) {
    const questionKey = `${entry.word}:${currentTestIndex}`;
    speakingTestFlow.handleSuccess(questionKey);
  }

  if (selectedTestMode === 'dictation') {
    dictationStage = 'word';
    dictationWrongAttempts = 0;  // Reset dictation wrong attempts
  }

  if (currentTestIndex + 1 >= testQueue.length) {
    showTestSummary();
    isTestTransitioning = false;
    return;
  }

  currentTestIndex += 1;
  updateTestDisplay();
  isTestTransitioning = false;
}

function startLearnSession() {
  const selectedInput = document.querySelector('input[name="learn-word"]:checked');
  const count = Number(learnCount.value);

  if (!selectedInput) {
    learnFeedback.textContent = 'Vui lòng chọn một từ để luyện.';
    return;
  }

  const selectedWord = selectedInput.value;
  const wordEntry = findVocabularyEntry(selectedWord);
  if (!wordEntry) {
    learnFeedback.textContent = 'Từ đã chọn không tồn tại. Vui lòng tải lại.';
    return;
  }

  learnQueue = buildLearnQueue([wordEntry], count);
  if (!learnQueue.length) {
    learnFeedback.textContent = 'Không thể bắt đầu luyện. Thêm từ mới.';
    return;
  }

  currentLearnIndex = 0;
  isHiddenWord = false;
  selectedLearnReadingMode = normalizeLearnReadingMode(learnReadingMode?.value || selectedLearnReadingMode);
  learnFeedback.textContent = '';
  setLearnSessionVisibility(true);
  updateLearnDisplay();
  speakLearnWord(learnQueue[currentLearnIndex]);
  learnAnswer.value = '';
  testTimeout(() => learnAnswer.focus(), 120);
}

function startTestSession() {
  cancelAutoNext();
  cancelSpeakingAutoNext();
  cancelTestGameTimer();
  cancelTypingArcade();
  cleanupSpeechSession({ preservePending: false });
  if (!selectedTestMode) {
    testFeedback.textContent = 'Vui lòng chọn một chế độ Test trước.';
    return;
  }

  const words = getWordsFromFilters(testTopicFilter.value, testSubtopicFilter.value);
  if (!words.length) {
    testFeedback.textContent = 'Không có từ để test theo bộ lọc hiện tại. Vui lòng chọn lại.';
    return;
  }

  testQueue = buildTestQueue(words);
  currentTestIndex = 0;
  isTestTransitioning = false;
  testScore = 0;
  testWrong = 0;
  dictationWrongAttempts = 0;
  dictationStage = 'word';
  testGameHeartsLeft = 3;
  testGameStreakCount = 0;
  testGameXpCount = 0;
  testGameMaxStreak = 0;
  typingArcadeSpeedMultiplier = 1;
  typingArcadeWaveNumber = 0;
  typingArcadeQueueIndex = 0;
  typingArcadeResolvedWordCount = 0;
  typingArcadeStartTargetCount = Number(typingArcadeStartCountSelect?.value) || 2;
  typingArcadeCurrentWaveTargetCount = typingArcadeStartTargetCount;
  typingArcadeAutoIncrease = Boolean(typingArcadeAutoIncreaseCheckbox?.checked);
  testGameSecondsLeft = 30;
  if (testGameTime) {
    testGameTime.textContent = '30s';
    testGameTime.classList.remove('timer-warning');
  }
  testFeedback.textContent = '';
  setTestSessionVisibility(true);
  updateTestDisplay();
  testSummary.classList.add('hidden');
  testSubmit.classList.remove('hidden');
  testRetry?.classList.add('hidden');
  testSkip?.classList.add('hidden');
  testNext.classList.add('hidden');
  testMessage.textContent = '';
  testAnswer.value = '';
  sessionActive = true;
  if (selectedTestMode === 'game') {
    gameFormatChoice.disabled = true;
    gameFormatTyping.disabled = true;
    gameFormatArcade.disabled = true;
  }
  if (selectedTestMode === 'game' && gameInputMode === 'arcade') {
    typingArcade.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function updateDuplicateStatus() {
  const currentWord = inputWord.value.trim();
  if (!currentWord) {
    duplicateStatus.classList.add('hidden');
    duplicateCard.classList.add('hidden');
    duplicateStatus.textContent = '';
    addSubmitButton.disabled = false;
    return;
  }

  const duplicateEntry = findDuplicateVocabularyEntry(getVocabularySnapshot(), currentWord, editingWord || '');
  const duplicateMeaningValue = getMeaningDisplayValue(duplicateEntry, getCurrentMeaningLanguage());
  if (duplicateEntry) {
    duplicateStatus.classList.remove('hidden');
    duplicateStatus.classList.add('is-duplicate');
    duplicateStatus.classList.remove('is-new');
    duplicateStatus.innerHTML = '<span class="duplicate-pill">⚠️ Từ này đã tồn tại trong bộ từ vựng</span>';
    duplicateCard.classList.remove('hidden');
    duplicateCard.innerHTML = `
      <div class="duplicate-card-top">
        <div>
          <h4>${duplicateEntry.word}</h4>
          <p>${duplicateEntry.topic} / ${duplicateEntry.subTopic}</p>
        </div>
        <div class="duplicate-actions">
          <button type="button" class="secondary-button duplicate-action-button" id="duplicate-view">👁 Xem</button>
          <button type="button" class="secondary-button duplicate-action-button" id="duplicate-edit">✏ Chỉnh sửa</button>
        </div>
      </div>
      <div class="duplicate-card-details">
        <p><strong>${getActiveDisplayConfig().meaningLabel}:</strong> ${duplicateMeaningValue}</p>
        <p><strong>Example:</strong> ${duplicateEntry.example}</p>
        <p><strong>IPA:</strong> ${duplicateEntry.ipa || '—'}</p>
      </div>
    `;
    duplicateCard.querySelector('#duplicate-view')?.addEventListener('click', () => scrollToWordCard(duplicateEntry.word));
    duplicateCard.querySelector('#duplicate-edit')?.addEventListener('click', () => {
      startEditMode(duplicateEntry);
      showPage('add');
    });
    addSubmitButton.disabled = true;
    return;
  }

  duplicateStatus.classList.remove('hidden');
  duplicateStatus.classList.remove('is-duplicate');
  duplicateStatus.classList.add('is-new');
  duplicateStatus.innerHTML = '<span class="duplicate-pill duplicate-pill-new">🟢 New Word</span>';
  duplicateCard.classList.add('hidden');
  duplicateCard.innerHTML = '';
  addSubmitButton.disabled = false;
}

function getVocabularySnapshot() {
  if (!vocabulary.length) {
    vocabulary = loadVocabulary();
  }
  return vocabulary;
}

function scrollToWordCard(word) {
  const targetCard = Array.from(wordList.querySelectorAll('.word-item')).find((card) => normalizeWordKey(card.dataset.word) === normalizeWordKey(word));
  if (!targetCard) {
    return;
  }

  targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  targetCard.classList.add('is-highlighted');
  if (duplicateHighlightTimer) {
    window.clearTimeout(duplicateHighlightTimer);
  }
  duplicateHighlightTimer = window.setTimeout(() => {
    targetCard.classList.remove('is-highlighted');
  }, 2400);
}

function renderWordSuggestions() {
  const query = inputWord.value.trim();
  const suggestions = filterWordSuggestions(getVocabularySnapshot(), query, 10);
  wordSuggestionItems = suggestions;

  if (!query || !suggestions.length) {
    hideWordSuggestions();
    return;
  }

  wordSuggestions.innerHTML = suggestions
    .map(
      (entry, index) => `
        <li class="suggestion-item ${index === activeSuggestionIndex ? 'active' : ''}" role="option" data-word="${entry.word}">
          ${entry.word}
        </li>
      `,
    )
    .join('');

  wordSuggestions.classList.remove('hidden');
}

function hideWordSuggestions() {
  wordSuggestions.classList.add('hidden');
  wordSuggestions.innerHTML = '';
  activeSuggestionIndex = -1;
  wordSuggestionItems = [];
}

function selectSuggestion() {
  const targetIndex = activeSuggestionIndex >= 0 ? activeSuggestionIndex : 0;
  const selected = wordSuggestionItems[targetIndex];
  if (!selected) {
    return false;
  }

  if (inputWord) inputWord.value = selected.word;
  hideWordSuggestions();
  return true;
}

function startEditMode(entry) {
  editingWord = entry.word;
  addSubmitButton.textContent = 'Cập nhật';
  addSubmitButton.disabled = false;
  addCancelButton.classList.remove('hidden');
  addFeedback.textContent = '';

  const topic = entry.topic || DEFAULT_TOPIC;
  const subTopic = entry.subTopic || DEFAULT_SUBTOPIC;
  const exampleValue = entry.example || entry.basicExample || entry.examples?.basic || entry.examples?.example || '';
  refreshAddFormTopicList(topic);
  inputTopic.value = topic;
  refreshAddFormSubtopicList(topic, subTopic);
  inputSubtopic.value = subTopic;
  inputType.value = entry.type || DEFAULT_TYPE;
  inputWord.value = entry.word || '';
  inputMeaning.value = getMeaningValue(entry, getCurrentMeaningLanguage()) || '';
  if (inputEnglishDefinition) {
    inputEnglishDefinition.value = entry.englishDefinition || entry.definition || entry.meanings?.english || '';
  }
  if (inputPos) {
    inputPos.value = entry.partOfSpeech || entry.pos || '';
  }
  inputIpa.value = entry.ipa || '';
  // definition removed from form
  const normalizedSynonyms = normalizeSupportList(entry.synonyms);
  const normalizedAntonyms = normalizeSupportList(entry.antonyms);
  inputSynonyms.value = normalizedSynonyms.map((s) => s.word).join(', ');
  inputAntonyms.value = normalizedAntonyms.map((s) => s.word).join(', ');
  if (inputWordFamily) {
    inputWordFamily.value = normalizeSupportList(entry.wordFamily).map((item) => item.word).join(', ');
  }
  if (inputFixedPhrases) {
    inputFixedPhrases.value = normalizeSupportList(entry.fixedExpressions || entry.fixedPhrases).map((item) => item.word).join(', ');
  }
  currentMeaningsAnalysis = (entry.meaningsAnalysis && Array.isArray(entry.meaningsAnalysis)) ? entry.meaningsAnalysis : [];
  currentSupportSynonyms = normalizedSynonyms;
  currentSupportAntonyms = normalizedAntonyms;
  currentSupportWordFamily = normalizeSupportList(entry.wordFamily);
  currentSupportFixedPhrases = normalizeSupportList(entry.fixedExpressions || entry.fixedPhrases);
  currentSupportCollocations = normalizeSupportList(entry.collocations);
  currentSupportSentencePatterns = normalizeSupportList(entry.sentencePatterns);
  currentSupportCommonExpressions = normalizeSupportList(entry.commonExpressions);
  currentSupportCommonMistakes = normalizeSupportList(entry.commonMistakes);
  if (inputExample) inputExample.value = exampleValue;
  syncExampleTextareaHeights();
  hideWordSuggestions();
  updateDuplicateStatus();
  renderSupportEditorSections();
  if (inputWord && typeof inputWord.focus === 'function') inputWord.focus();
}

// ===== AI EXPANSION PIPELINE =====

function getAIExpansionContext() {
  const word = inputWord?.value?.trim() || '';
  return {
    word,
    meaning: inputMeaning?.value?.trim() || '',
    topic: inputTopic?.value || '',
    subTopic: inputSubtopic?.value || '',
  };
}

async function handleAIStep(stepKey) {
  const ctx = getAIExpansionContext();
  if (!ctx.word) { addFeedback.textContent = 'Vui lòng nhập từ trước.'; return; }
  addFeedback.textContent = '⏳ Đang tạo ' + stepKey + '...';
  try {
    const result = await runStep(stepKey, ctx.word, ctx);
    if (result.success) {
      const uiState = mapResultsToUIState([result]);
      if (stepKey === 'basic') {
        if (result.data?.ipa) inputIpa.value = result.data.ipa;
        if (result.data?.example) inputExample.value = result.data.example;
      }
      if (uiState.synonyms) currentSupportSynonyms = mergeSupportLists(currentSupportSynonyms, uiState.synonyms);
      if (uiState.antonyms) currentSupportAntonyms = mergeSupportLists(currentSupportAntonyms, uiState.antonyms);
      if (uiState.wordFamily) currentSupportWordFamily = mergeSupportLists(currentSupportWordFamily, uiState.wordFamily);
      if (uiState.collocations) currentSupportCollocations = mergeSupportLists(currentSupportCollocations, uiState.collocations);
      if (uiState.sentencePatterns) currentSupportSentencePatterns = mergeSupportLists(currentSupportSentencePatterns, uiState.sentencePatterns);
      renderSupportEditorSections();
      addFeedback.textContent = '✅ Đã tạo ' + stepKey + ' thành công.';
    } else {
      addFeedback.textContent = '❌ Lỗi ' + stepKey + ': ' + (result.error || 'Không xác định');
    }
  } catch (err) {
    addFeedback.textContent = '❌ Lỗi ' + stepKey + ': ' + err.message;
  }
}

async function handleGenerateAll() {
  const ctx = getAIExpansionContext();
  if (!ctx.word) { addFeedback.textContent = 'Vui lòng nhập từ trước.'; return; }
  generateSupportDataButton.disabled = true;
  generateSupportDataButton.textContent = '⏳ Đang phân tích từ...';
  if (quickAiGenerateButton) {
    quickAiGenerateButton.disabled = true;
    quickAiGenerateButton.innerHTML = '⏳ <span>Đang điền</span>';
  }
  addFeedback.textContent = '⏳ Đang phân tích tất cả nghĩa (bước 1/2)...';
  try {
    const results = await generateAll(ctx.word, ctx);
    const uiState = mapResultsToUIState(results);
    
    // 1. meaningsAnalysis — per-meaning data
    if (uiState.meaningsAnalysis && uiState.meaningsAnalysis.length) {
      currentMeaningsAnalysis = uiState.meaningsAnalysis;
      addFeedback.textContent = '✅ Phân tích nghĩa xong. Đang điền dữ liệu...';
    }
    
    // 2. Auto-fill basic fields from aggregated data
    if (uiState._aggregated && uiState._aggregated.basic) {
      const agg = uiState._aggregated;
      if (agg.basic.ipa) inputIpa.value = agg.basic.ipa;
      if (agg.basic.example) inputExample.value = agg.basic.example;
      if (agg.basic.meaning && !inputMeaning.value) inputMeaning.value = agg.basic.meaning;
    }
    
    // Also try from basic step directly
    const basicResult = results.find(r => r.step === 'basic');
    if (basicResult?.success && basicResult.data) {
      if (basicResult.data.ipa && !inputIpa.value) inputIpa.value = basicResult.data.ipa;
      if (basicResult.data.example && !inputExample.value) inputExample.value = basicResult.data.example;
      if (basicResult.data.meaning && !inputMeaning.value) inputMeaning.value = basicResult.data.meaning;
    }
    
    // 3. Auto-fill flat support lists from aggregated data
    if (uiState._aggregated) {
      const agg = uiState._aggregated;
      if (agg.synonyms && agg.synonyms.length) currentSupportSynonyms = mergeSupportLists(currentSupportSynonyms, agg.synonyms);
      if (agg.antonyms && agg.antonyms.length) currentSupportAntonyms = mergeSupportLists(currentSupportAntonyms, agg.antonyms);
      if (agg.wordFamily && agg.wordFamily.length) currentSupportWordFamily = mergeSupportLists(currentSupportWordFamily, agg.wordFamily);
      if (agg.collocations && agg.collocations.length) currentSupportCollocations = mergeSupportLists(currentSupportCollocations, agg.collocations);
      if (agg.sentencePatterns && agg.sentencePatterns.length) currentSupportSentencePatterns = mergeSupportLists(currentSupportSentencePatterns, agg.sentencePatterns);
    }
    
    renderSupportEditorSections();
    
    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;
    const meaningsCount = currentMeaningsAnalysis.length;
    if (failCount === 0) {
      addFeedback.textContent = `✅ Hoàn thành ${results.length} bước. Phát hiện ${meaningsCount} nghĩa. Dữ liệu đã điền vào form.`;
    } else {
      addFeedback.textContent = `✅ ${successCount} bước thành công, ${failCount} bước thất bại. ${meaningsCount} nghĩa được phát hiện.`;
    }
  } catch (err) {
    addFeedback.textContent = '❌ Lỗi: ' + err.message;
  } finally {
    generateSupportDataButton.disabled = false;
    generateSupportDataButton.textContent = '✨ Tạo tất cả';
    if (quickAiGenerateButton) {
      quickAiGenerateButton.disabled = false;
      quickAiGenerateButton.innerHTML = '✦ <span>AI điền</span>';
    }
  }
}

function bindEvents() {
  pageButtons.forEach((button) => {
    button.addEventListener('click', () => showPage(button.dataset.page));
  });

  document.querySelectorAll('.mobile-nav-button').forEach((button) => {
    button.addEventListener('click', () => showPage(button.dataset.page));
  });

  addForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const word = inputWord?.value?.trim() || '';
    const meaning = inputMeaning?.value?.trim() || '';
    const englishDefinition = inputEnglishDefinition?.value?.trim() || '';
    const partOfSpeech = inputPos?.value?.trim() || '';
    const inputMode = document.querySelector('input[name="add-input-mode"]:checked')?.value || 'manual';
    let meanings = buildMeaningMap((editingWord ? vocabulary.find((item) => normalizeWordKey(item.word) === normalizeWordKey(editingWord)) : null)?.meanings || {}, getCurrentMeaningLanguage(), meaning);
    if (englishDefinition) {
      meanings = { ...meanings, english: englishDefinition };
    }
    let ipa = inputIpa?.value?.trim() || '';
    const parsedSynonyms = normalizeSupportList(inputSynonyms?.value || '');
    const parsedAntonyms = normalizeSupportList(inputAntonyms?.value === 'Không có từ trái nghĩa' ? '' : (inputAntonyms?.value || ''));
    const parsedWordFamily = normalizeSupportList(inputWordFamily?.value || '');
    const parsedFixedPhrases = normalizeSupportList(inputFixedPhrases?.value || '');
    const parsedCollocations = normalizeSupportList(currentSupportCollocations);
    const parsedSentencePatterns = normalizeSupportList(currentSupportSentencePatterns);
    const parsedCommonExpressions = normalizeSupportList(currentSupportCommonExpressions);
    const parsedCommonMistakes = normalizeSupportList(currentSupportCommonMistakes);
    const synonyms = mergeSupportLists(currentSupportSynonyms, parsedSynonyms);
    const antonyms = mergeSupportLists(currentSupportAntonyms, parsedAntonyms);
    const wordFamily = mergeSupportLists(currentSupportWordFamily, parsedWordFamily);
    const fixedPhrases = mergeSupportLists(currentSupportFixedPhrases, parsedFixedPhrases);
    const collocations = mergeSupportLists(currentSupportCollocations, parsedCollocations);
    const sentencePatterns = mergeSupportLists(currentSupportSentencePatterns, parsedSentencePatterns);
    const commonExpressions = mergeSupportLists(currentSupportCommonExpressions, parsedCommonExpressions);
    const commonMistakes = mergeSupportLists(currentSupportCommonMistakes, parsedCommonMistakes);
    const needsSupportEnrichment = (items) => Array.isArray(items) && items.some((item) => item && item.word && !item.meaning);
    const enrichedSynonyms = needsSupportEnrichment(synonyms) ? await enrichSupportEntriesWithMeanings(synonyms) : synonyms;
    const enrichedAntonyms = needsSupportEnrichment(antonyms) ? await enrichSupportEntriesWithMeanings(antonyms) : antonyms;
    const example = inputExample?.value?.trim() || '';
    const examples = { basic: example };
    const meaningsAnalysis = currentMeaningsAnalysis;
    let topic = inputTopic.value;
    let subTopic = inputSubtopic.value;
    let type = inputType?.value || DEFAULT_TYPE;

    if (!word || !meaning) {
      addFeedback.textContent = 'Vui lòng nhập đủ thông tin.';
      return;
    }

    if (topic === ADD_TOPIC_VALUE) {
      const newTopic = promptForNewTopic();
      if (!newTopic) {
        return;
      }
      topic = newTopic;
    }

    // Check if subtopic is in "not selected" state
    if (subTopic === SUBTOPIC_NOT_SELECTED_VALUE) {
      addFeedback.textContent = 'Vui lòng chọn Sub Topic.';
      return;
    }

    if (subTopic === ADD_SUBTOPIC_VALUE) {
      const activeTopic = topic === ADD_TOPIC_VALUE ? DEFAULT_TOPIC : topic;
      const newSubTopic = promptForNewSubTopic(activeTopic);
      if (!newSubTopic) {
        return;
      }
      subTopic = newSubTopic;
    }

    if (!ipa) {
      ipa = await fetchWordIpa(word);
    }

    const duplicateEntry = findDuplicateVocabularyEntry(getVocabularySnapshot(), word, editingWord || '');
    if (duplicateEntry) {
      addFeedback.textContent = 'Word already exists.';
      updateDuplicateStatus();
      return;
    }

    try {
      if (editingWord) {
          await updateVocabularyEntryByWord(editingWord, { word, meaning, definition: englishDefinition, englishDefinition, partOfSpeech, inputMode, example, ipa, synonyms: enrichedSynonyms, antonyms: enrichedAntonyms, wordFamily, fixedPhrases, fixedExpressions: fixedPhrases, collocations, sentencePatterns, commonExpressions, commonMistakes, topic, subTopic, type, meanings, examples, meaningsAnalysis });
        addFeedback.textContent = 'Cập nhật thành công.';
      } else {
          await addVocabularyEntry({ word, meaning, definition: englishDefinition, englishDefinition, partOfSpeech, inputMode, example, ipa, synonyms: enrichedSynonyms, antonyms: enrichedAntonyms, wordFamily, fixedPhrases, fixedExpressions: fixedPhrases, collocations, sentencePatterns, commonExpressions, commonMistakes, topic, subTopic, type, meanings, examples, meaningsAnalysis });
        addFeedback.textContent = 'Lưu từ thành công.';
      }

      resetAddForm();
      refreshFilterControls();
      renderWordList();
      renderLearnSelection();
      renderTestState();
    } catch (error) {
      addFeedback.textContent = error.message;
    }
  });

  addCancelButton.addEventListener('click', () => {
    resetAddForm();
  });

  inputWord.addEventListener('input', () => {
    activeSuggestionIndex = -1;
    renderWordSuggestions();
    updateDuplicateStatus();
  });

  inputExample?.addEventListener('input', () => autoResizeTextarea(inputExample));
  aiExpansionEditor?.addEventListener('click', handleSupportEditorAction);

  generateSupportDataButton?.addEventListener('click', handleGenerateAll);
  quickAiGenerateButton?.addEventListener('click', handleGenerateAll);

  inputWord.addEventListener('focus', () => {
    renderWordSuggestions();
    updateDuplicateStatus();
  });

  inputWord.addEventListener('blur', () => {
    window.setTimeout(() => {
      hideWordSuggestions();
    }, 140);
  });

  inputWord.addEventListener('keydown', (event) => {
    if (!wordSuggestionItems.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeSuggestionIndex = (activeSuggestionIndex + 1) % wordSuggestionItems.length;
      renderWordSuggestions();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeSuggestionIndex = activeSuggestionIndex <= 0 ? wordSuggestionItems.length - 1 : activeSuggestionIndex - 1;
      renderWordSuggestions();
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      if (selectSuggestion()) {
        return;
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      hideWordSuggestions();
    }
  });

  wordSuggestions.addEventListener('mousedown', (event) => {
    const suggestionItem = event.target.closest('.suggestion-item');
    if (!suggestionItem) {
      return;
    }

    event.preventDefault();
    inputWord.value = suggestionItem.dataset.word;
    hideWordSuggestions();
    inputMeaning.focus();
  });

  wordList.addEventListener('click', async (event) => {
    const editButton = event.target.closest('.edit-word');
    if (editButton) {
      const wordItem = editButton.closest('.word-item');
      if (!wordItem) {
        return;
      }
      const entryToEdit = vocabulary.find((item) => normalizeWordKey(item.word) === normalizeWordKey(wordItem.dataset.word));
      if (entryToEdit) {
        startEditMode(entryToEdit);
      }
      return;
    }

    const deleteButton = event.target.closest('.delete-word');
    if (!deleteButton) {
      return;
    }
    const wordItem = deleteButton.closest('.word-item');
    if (!wordItem) {
      return;
    }
    const wordToDelete = wordItem.dataset.word;
    await removeVocabularyEntry(wordToDelete);
    resetAddForm();
    refreshFilterControls();
    renderWordList();
    renderLearnSelection();
    renderTestState();
  });

  inputTopic.addEventListener('focus', () => {
    inputTopic.dataset.previousValue = inputTopic.value;
  });

  inputTopic.addEventListener('change', async () => {
    updateDuplicateStatus();
    if (inputTopic.value === ADD_TOPIC_VALUE) {
      const previousTopic = inputTopic.dataset.previousValue || DEFAULT_TOPIC;
      const newTopic = await promptForNewTopic();
      if (newTopic) {
        refreshAddFormTopicList(newTopic);
        inputTopic.value = newTopic;
        loadAddFormSubtopicListNotSelected(newTopic);
      } else {
        refreshAddFormTopicList(previousTopic);
        inputTopic.value = previousTopic;
      }
      return;
    }
    // When user actively changes to a different topic, reset subtopic to "not selected" state
    loadAddFormSubtopicListNotSelected(inputTopic.value);
  });

  inputSubtopic.addEventListener('focus', () => {
    inputSubtopic.dataset.previousValue = inputSubtopic.value;
  });

  inputSubtopic.addEventListener('change', async () => {
    updateDuplicateStatus();
    if (inputSubtopic.value === ADD_SUBTOPIC_VALUE) {
      const topicName = inputTopic.value === ADD_TOPIC_VALUE ? DEFAULT_TOPIC : inputTopic.value;
      const previousSubTopic = inputSubtopic.dataset.previousValue || DEFAULT_SUBTOPIC;
      const newSubTopic = await promptForNewSubTopic(topicName);
      if (newSubTopic) {
        refreshAddFormSubtopicList(topicName, newSubTopic);
        inputSubtopic.value = newSubTopic;
      } else {
        refreshAddFormSubtopicList(topicName, previousSubTopic);
        inputSubtopic.value = previousSubTopic;
      }
    }
  });

  document.getElementById('rename-topic')?.addEventListener('click', async () => {
    const topicName = getActiveTopicValue();
    const newTopicName = promptForRenameTopic(topicName);
    if (!newTopicName) {
      return;
    }

    try {
      await renameTopic(topicName, newTopicName);
      addFeedback.textContent = 'Đổi tên Topic thành công.';
      refreshAddFormTopicList(newTopicName);
      refreshFilterControls();
      renderWordList();
      renderLearnSelection();
      renderTestState();
    } catch (error) {
      addFeedback.textContent = error.message;
    }
  });

  document.getElementById('delete-topic')?.addEventListener('click', async () => {
    const topicName = getActiveTopicValue();
    if (!topicName || !window.confirm(`Xóa Topic "${topicName}" và tất cả từ liên quan?`)) {
      return;
    }

    try {
      await deleteTopic(topicName);
      addFeedback.textContent = 'Topic đã được xóa.';
      refreshAddFormTopicList(DEFAULT_TOPIC);
      refreshFilterControls();
      renderWordList();
      renderLearnSelection();
      renderTestState();
    } catch (error) {
      addFeedback.textContent = error.message;
    }
  });

  document.getElementById('rename-subtopic')?.addEventListener('click', async () => {
    const topicName = getActiveTopicValue();
    const subTopicName = getActiveSubTopicValue();
    const newSubTopicName = promptForRenameSubTopic(topicName, subTopicName);
    if (!newSubTopicName) {
      return;
    }

    try {
      await renameSubTopic(topicName, subTopicName, newSubTopicName);
      addFeedback.textContent = 'Đổi tên Sub Topic thành công.';
      refreshAddFormSubtopicList(topicName, newSubTopicName);
      refreshFilterControls();
      renderWordList();
      renderLearnSelection();
      renderTestState();
    } catch (error) {
      addFeedback.textContent = error.message;
    }
  });

  document.getElementById('delete-subtopic')?.addEventListener('click', async () => {
    const topicName = getActiveTopicValue();
    const subTopicName = getActiveSubTopicValue();
    if (!subTopicName || !window.confirm(`Xóa Sub Topic "${subTopicName}" và tất cả từ liên quan?`)) {
      return;
    }

    try {
      await deleteSubTopic(topicName, subTopicName);
      addFeedback.textContent = 'Sub Topic đã được xóa.';
      refreshAddFormSubtopicList(topicName, DEFAULT_SUBTOPIC);
      refreshFilterControls();
      renderWordList();
      renderLearnSelection();
      renderTestState();
    } catch (error) {
      addFeedback.textContent = error.message;
    }
  });

  learnTopicFilter.addEventListener('change', () => {
    updateLearnFilterSubtopics();
    renderLearnSelection();
  });

  learnSubtopicFilter.addEventListener('change', () => {
    renderLearnSelection();
  });

  sortBySelect?.addEventListener('change', () => {
    renderWordList();
  });

  wordSearchInput?.addEventListener('input', () => {
    renderWordList();
  });

  languageSelect?.addEventListener('change', async () => {
    vocabularySyncComplete = false;
    setSyncStatus('syncing');
    setCurrentLanguage(languageSelect.value);
    renderLanguageSelector();
    updateDynamicLabels();
    await ensureVocabularyLoaded();
    vocabularySyncComplete = true;
    const syncError = getVocabularySyncError();
    if (syncError) {
      setSyncStatus('error', syncError.message);
    } else if (isVocabularySyncInitialized()) {
      setSyncStatus('synced', `${loadVocabulary().length} mục`);
    } else {
      const cachedCount = loadVocabulary().length;
      setSyncStatus('synced', cachedCount ? `${cachedCount} mục • dữ liệu offline` : 'Sẵn sàng • dữ liệu offline');
    }
    await ensurePreferencesLoaded();
    refreshAddFormTopicList();
    refreshFilterControls();
    renderWordList();
    renderLearnSelection();
    renderTestState();
    updateDuplicateStatus();
  });

  meaningLanguageSelect?.addEventListener('change', () => {
    setCurrentMeaningLanguage(meaningLanguageSelect.value);
    renderMeaningLanguageSelector();
    updateDynamicLabels();
    if (document.getElementById('page-add').classList.contains('active')) {
      void renderWordList();
    } else if (document.getElementById('page-learn').classList.contains('active')) {
      renderLearnSelection();
    }
    if (learnQueue[currentLearnIndex]) {
      updateLearnDisplay();
    }
  });

  filterTypeSelect?.addEventListener('change', () => {
    renderWordList();
  });

  testTopicFilter.addEventListener('change', () => {
    updateTestFilterSubtopics();
    renderTestState();
  });

  testSubtopicFilter.addEventListener('change', () => {
    renderTestState();
  });

  learnReadingMode?.addEventListener('change', () => {
    selectedLearnReadingMode = normalizeLearnReadingMode(learnReadingMode.value);
    if (sessionActive && learnQueue[currentLearnIndex]) {
      speakLearnWord(learnQueue[currentLearnIndex]);
    }
  });

  const pronunciationSpeedSelect = document.getElementById('pronunciation-speed-select');
  pronunciationSpeedSelect?.addEventListener('change', (event) => {
    setPlaybackRate(event.target.value);
  });

  learnStart.addEventListener('click', startLearnSession);
  learnCheck.addEventListener('click', processLearnCheck);
  learnKnown.addEventListener('click', processLearnKnown);
  learnToggle.addEventListener('click', processLearnToggle);
  learnReplay.addEventListener('click', replayLearnWord);

  testModeGame?.addEventListener('click', () => setSelectedTestMode('game'));
  testModeTypingArcade?.addEventListener('click', () => setSelectedTestMode('typing-arcade'));
  testModeSpeaking.addEventListener('click', () => setSelectedTestMode('speaking'));
  testModeDictation.addEventListener('click', () => setSelectedTestMode('dictation'));
  gameFormatChoice?.addEventListener('click', () => {
    gameInputMode = 'choice';
    updateGameFormatSelection();
  });
  gameFormatTyping?.addEventListener('click', () => {
    gameInputMode = 'typing';
    updateGameFormatSelection();
  });
  gameFormatArcade?.addEventListener('click', () => {
    gameInputMode = 'arcade';
    updateGameFormatSelection();
  });
  testStart.addEventListener('click', startTestSession);
  testListen.addEventListener('click', processTestListening);
  testRecord.addEventListener('click', processTestRecording);
  testSubmit.addEventListener('click', processTestSubmission);
  testNext.addEventListener('click', proceedToNextTestQuestion);
  testRetry?.addEventListener('click', handleSpeakingTestRetry);
  testSkip?.addEventListener('click', handleSpeakingTestSkip);
  soundToggle?.addEventListener('click', () => {
    setSoundEnabled(!soundEnabled);
  });
  testRestart.addEventListener('click', () => {
    resetTestSession();
    testFeedback.textContent = 'Bạn có thể bắt đầu lại test bất cứ lúc nào.';
  });

  speakingModeSelect?.addEventListener('change', () => {
    selectedSpeakingMode = normalizeSpeakingMode(speakingModeSelect.value);
    if (selectedTestMode === 'speaking' && testQueue[currentTestIndex]) {
      updateTestDisplay();
    }
  });

  dictationModeSelect?.addEventListener('change', () => {
    selectedDictationMode = normalizeDictationMode(dictationModeSelect.value);
    if (selectedTestMode === 'dictation' && testQueue[currentTestIndex]) {
      updateTestDisplay();
    }
  });

  testGameChoices?.addEventListener('click', (event) => {
    const button = event.target.closest('.test-choice-button');
    if (button) {
      handleTestGameChoice(button);
    }
  });
  typingArcadeInput?.addEventListener('input', handleTypingArcadeInput);
  typingArcadePauseButton?.addEventListener('click', toggleTypingArcadePause);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && document.activeElement === learnAnswer) {
      event.preventDefault();
      processLearnCheck();
    }

    if (event.key === 'Enter' && document.activeElement === testAnswer) {
      event.preventDefault();
      if (testSubmit.classList.contains('hidden')) {
        proceedToNextTestQuestion();
      } else {
        processTestSubmission();
      }
    }
  });
}
function setupAddModeTabs() {
  const tabs = [...document.querySelectorAll('[data-add-mode]')];
  const form = document.querySelector('#add-form');
  const bulkPanel = document.querySelector('#bulk-import-panel');

  if (!tabs.length || !form || !bulkPanel) {
    return;
  }

  const selectMode = (mode) => {
    tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.addMode === mode));
    form.classList.toggle('add-mode-quick', mode === 'quick');
    form.classList.toggle('add-mode-detailed', mode === 'detailed');
    form.classList.toggle('hidden', mode === 'file');
    bulkPanel.classList.toggle('hidden', mode !== 'file');

    if (mode === 'file') {
      bulkPanel.open = true;
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => selectMode(tab.dataset.addMode));
  });

  document.querySelector('#bulk-import-cancel')?.addEventListener('click', () => selectMode('quick'));
  document.querySelector('#bulk-import-another')?.addEventListener('click', () => {
    document.querySelector('#bulk-import-file')?.click();
  });

  selectMode('quick');
}

function setupCrossOriginMigration() {
  const port = window.location.port;
  const exportButton = document.querySelector('#export-vocabulary');
  const importButton = document.querySelector('#import-vocabulary');
  const importFile = document.querySelector('#import-vocabulary-file');

  if (port === '5500') {
    importButton?.classList.remove('hidden');
    importButton?.addEventListener('click', () => importFile?.click());
    importFile?.addEventListener('change', async () => {
      const file = importFile.files?.[0];
      if (!file) {
        return;
      }

      try {
        const parsed = JSON.parse(await file.text());
        const snapshot = parsed.snapshot || parsed;
        setSyncStatus('syncing', 'Đang nhập dữ liệu từ file');
        const results = await Promise.all([
          migrateSnapshotToFirestore(snapshot, 'english'),
          migrateSnapshotToFirestore(snapshot, 'japanese'),
          migrateSnapshotToFirestore(snapshot, 'chinese'),
        ]);
        if (results.every(Boolean)) {
          setSyncStatus('synced', `${loadVocabulary().length} mục`);
          await refreshVocabularySync(getCurrentLanguage());
        } else {
          setSyncStatus('error', 'Không thể nhập toàn bộ dữ liệu');
        }
      } catch (error) {
        console.error('Failed to import vocabulary data', error);
        setSyncStatus('error', 'File dữ liệu không hợp lệ');
      } finally {
        importFile.value = '';
      }
    });
    return;
  }

  if (port === '8000') {
    exportButton?.classList.remove('hidden');
    exportButton?.addEventListener('click', () => {
      const localStorageData = {};
      for (let index = 0; index < window.localStorage.length; index += 1) {
        const key = window.localStorage.key(index);
        if (key) {
          localStorageData[key] = window.localStorage.getItem(key);
        }
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        snapshot: getCrossOriginMigrationSnapshot(),
        localStorage: localStorageData,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vocabulary-trainer-8000-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    });
  }
}


async function initializeApp() {
  setupAddModeTabs();
  setupCrossOriginMigration();
  bindEvents();
  initPronunciationUI({
    speakPromptSlow: () => {
      setPlaybackRate(0.75);
      if (selectedTestMode === 'speaking') {
        const currentEntry = testQueue[currentTestIndex];
        if (currentEntry) {
          const promptText = getSpeakingPromptText(selectedSpeakingMode, currentEntry);
          resetPronunciationForQuestion(promptText);
          showPronunciationGuide(promptText);
          speakSpeakingPrompt(currentEntry);
        }
      }
    },
    stopRecording: () => {
      if (testRecognition) {
        stopVoiceRecognition();
        speechStateMachine.reset();
        onRecordingStop();
      }
    },
    startPronunciationForWord: (word) => {
      selectedTestMode = 'speaking';
      setSelectedTestMode('speaking');
      if (word && vocabulary.some((entry) => normalizeWordKey(entry.word) === normalizeWordKey(word))) {
        const entry = vocabulary.find((item) => normalizeWordKey(item.word) === normalizeWordKey(word));
        if (entry) {
          testQueue = [entry];
          currentTestIndex = 0;
          updateTestDisplay();
        }
      }
    },
  });
  initializeAudio();
  renderLanguageSelector();
  renderMeaningLanguageSelector();
  updateDynamicLabels();
  window.addEventListener('vocabulary-storage-updated', (event) => {
    const updatedWords = Array.isArray(event.detail) ? event.detail : loadVocabulary();
    const activePage = [...pages].find((page) => page.classList.contains('active'))?.id;

    updateVocabularyStatistics(updatedWords);
    const syncError = getVocabularySyncError();
    if (syncError) {
      setSyncStatus('error', syncError.message);
    } else if (vocabularySyncComplete && isVocabularySyncInitialized()) {
      setSyncStatus('synced', `${updatedWords.length} mục`);
    } else {
      setSyncStatus('synced', updatedWords.length ? `${updatedWords.length} mục • dữ liệu offline` : 'Sẵn sàng • dữ liệu offline');
    }
    refreshFilterControls();
    updateLearnQueueFromVocabulary(updatedWords);

    if (activePage === 'page-add') {
      const currentTopic = inputTopic.value && inputTopic.value !== ADD_TOPIC_VALUE ? inputTopic.value : DEFAULT_TOPIC;
      const currentSubTopic = inputSubtopic.value && inputSubtopic.value !== SUBTOPIC_NOT_SELECTED_VALUE ? inputSubtopic.value : DEFAULT_SUBTOPIC;
      refreshAddFormTopicList(currentTopic);

      const topics = getStoredTopics();
      if (!topics.some((topic) => topic === currentTopic)) {
        refreshAddFormTopicList(DEFAULT_TOPIC);
      } else {
        refreshAddFormSubtopicList(currentTopic, currentSubTopic);
      }

      void renderWordList();
      updateDuplicateStatus();
    } else if (activePage === 'page-learn') {
      renderLearnSelection(updatedWords);
    } else if (activePage === 'page-test') {
      renderTestState();
    }
  });
  syncVocabularyButton?.addEventListener('click', async () => {
    setSyncStatus('syncing');
    await refreshVocabularySync(getCurrentLanguage());
    const syncError = getVocabularySyncError();
    if (syncError) {
      setSyncStatus('error', syncError.message);
    } else if (isVocabularySyncInitialized()) {
      setSyncStatus('synced', `${loadVocabulary().length} mục`);
    } else {
      setSyncStatus('synced', `${loadVocabulary().length} mục • dữ liệu ngoại tuyến`);
    }
    refreshAddFormTopicList();
    refreshFilterControls();
    renderWordList();
    renderLearnSelection();
    renderTestState();
  });
  const cachedVocabularyCount = loadVocabulary().length;
  setSyncStatus('synced', cachedVocabularyCount ? `${cachedVocabularyCount} mục • dữ liệu offline` : 'Sẵn sàng • dữ liệu offline');
  void loadSoundSetting();
  renderLanguageSelector();
  renderMeaningLanguageSelector();
  updateDynamicLabels();
  refreshAddFormTopicList();
  refreshFilterControls();
  updateVocabularyStatistics(loadVocabulary());
  renderWordList();
  renderLearnSelection();
  renderTestState();
  setSelectedTestMode('');
  speakingModeWrapper?.classList.add('hidden');
  dictationModeWrapper?.classList.add('hidden');
  showPage('add');

  const startupVocabularyCount = loadVocabulary().length;
  setSyncStatus(
    startupVocabularyCount ? 'synced' : 'syncing',
    startupVocabularyCount ? `${startupVocabularyCount} mục • đang đồng bộ nền` : 'Đang khôi phục dữ liệu offline',
  );
  const startupUiTimeout = window.setTimeout(() => {
    if (!vocabularySyncComplete) {
      const cachedCount = loadVocabulary().length;
      if (cachedCount > 0) {
        setSyncStatus('syncing', `${cachedCount} mục • đang chờ dữ liệu mới nhất`);
      } else {
        setSyncStatus('syncing', 'Đang kết nối dữ liệu • chưa có dữ liệu cache');
      }
    }
  }, 3000);
  void ensurePreferencesLoaded();
  void Promise.resolve(ensureVocabularyLoaded()).then(() => {
    window.clearTimeout(startupUiTimeout);
    vocabularySyncComplete = true;
    const syncError = getVocabularySyncError();
    if (syncError) {
      setSyncStatus('error', syncError.message);
    } else if (isVocabularySyncInitialized()) {
      setSyncStatus('synced', `${loadVocabulary().length} mục`);
      void migrateLocalStorageToFirestore(getCurrentLanguage());
    } else {
      const cachedCount = loadVocabulary().length;
      setSyncStatus('synced', cachedCount ? `${cachedCount} mục • dữ liệu offline` : 'Sẵn sàng • dữ liệu offline');
    }
  }).catch(() => {
    window.clearTimeout(startupUiTimeout);
    const cachedCount = loadVocabulary().length;
    if (cachedCount > 0) {
      vocabularySyncComplete = true;
      setSyncStatus('synced', `${cachedCount} mục • dữ liệu offline`);
      return;
    }
    setSyncStatus('error');
  });
}

void initializeApp();
