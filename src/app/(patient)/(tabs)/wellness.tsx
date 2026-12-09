// src/app/(patient)/wellness.tsx
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Award,
  CheckCircle,
  CheckCircle2,
  ChevronRight,
  Flame,
  HeartHandshake,
  Moon,
  RotateCcw,
  Salad,
  Sparkles,
  Wind,
  XCircle,
} from 'lucide-react-native';
import { patientApi } from '../../../api/patient';
import { Button } from '../../../components/ui/Button';
import { Colors } from '../../../constants/theme';
import { DoshaDetailProfile, DoshaResult } from '../../../types/patient';

interface QuizOption {
  label: string;
  value: number;
}

interface QuizQuestion {
  id: string;
  doshaType: 'vata' | 'pitta' | 'kapha';
  text: string;
  options: QuizOption[];
}

interface QuizCategory {
  key: 'physical' | 'mental_behavioral' | 'lifestyle';
  title: string;
  questions: QuizQuestion[];
}

const CATEGORIES: QuizCategory[] = [
  {
    key: 'physical',
    title: 'Physical Characteristics',
    questions: [
      {
        id: 'ph_v1',
        doshaType: 'vata',
        text: 'Body Frame & Weight Tendency (Vata)',
        options: [
          { label: 'Solid, heavy frame; I gain weight very easily and find it hard to lose.', value: 0 },
          { label: 'Medium build; weight is stable and easy to manage.', value: 1 },
          { label: 'Light build; I occasionally lose weight when stressed but can regain it.', value: 2 },
          { label: 'Thin, light frame; I struggle to gain weight and lose it quickly.', value: 3 },
          { label: 'Extremely thin, delicate/tall frame with prominent joints; gaining weight is nearly impossible.', value: 4 },
        ],
      },
      {
        id: 'ph_v2',
        doshaType: 'vata',
        text: 'Skin & Hair Texture (Vata)',
        options: [
          { label: 'Smooth, oily, or thick skin and lustrous hair.', value: 0 },
          { label: 'Normal skin and hair with minimal dry spells.', value: 1 },
          { label: 'Mildly dry skin or frizzy hair, especially in dry weather.', value: 2 },
          { label: 'Noticeably dry, rough skin and brittle, split-end prone hair.', value: 3 },
          { label: 'Chronically dry, cracked skin and extremely thin, dry, coarse hair.', value: 4 },
        ],
      },
      {
        id: 'ph_v3',
        doshaType: 'vata',
        text: 'Cold Sensitivity & Digestion (Vata)',
        options: [
          { label: 'Warm hands/feet; strong, highly predictable appetite and digestion.', value: 0 },
          { label: 'Rarely feel unusually cold; digest most meals easily.', value: 1 },
          { label: 'Sometimes get cold extremities; appetite fluctuates occasionally with gas/bloating.', value: 2 },
          { label: 'Frequent cold hands/feet; unpredictable hunger and regular bloating or gas.', value: 3 },
          { label: 'Constant cold intolerance; highly erratic digestion (extreme bloating, gas, or constipation).', value: 4 },
        ],
      },
      {
        id: 'ph_v4',
        doshaType: 'vata',
        text: 'Sleep Pattern (Vata)',
        options: [
          { label: 'Deep, heavy sleep for 8+ hours; hard to wake up.', value: 0 },
          { label: 'Sound, moderate sleep; wake up feeling well-rested.', value: 1 },
          { label: 'Moderate sleep; occasionally wake up but fall back asleep easily.', value: 2 },
          { label: 'Light sleep; easily awakened by minor noises or thoughts; struggle to sleep soundly.', value: 3 },
          { label: 'Highly fitful, restless sleep (insomnia) with frequent waking; sleep less than 5-6 hours.', value: 4 },
        ],
      },
      {
        id: 'ph_p1',
        doshaType: 'pitta',
        text: 'Body Build (Pitta)',
        options: [
          { label: 'Thin/frail frame OR very broad/heavy frame.', value: 0 },
          { label: 'Moderately slim or stocky build without much muscle definition.', value: 1 },
          { label: 'Average build; can tone muscle with regular effort.', value: 2 },
          { label: 'Good muscle tone and athletic, medium-framed build.', value: 3 },
          { label: 'Well-defined, athletic, and symmetrical medium build; gain muscle easily.', value: 4 },
        ],
      },
      {
        id: 'ph_p2',
        doshaType: 'pitta',
        text: 'Skin Sensitivity & Hair (Pitta)',
        options: [
          { label: 'Cool, dry skin; thick, dark, coarse hair.', value: 0 },
          { label: 'Normal skin tolerance; hair is moderately thick and maintains natural color.', value: 1 },
          { label: 'Slightly warm skin; hair is somewhat fine or has early hints of thinning/greying.', value: 2 },
          { label: 'Warm, sensitive skin (occasional redness/sunburn); fine hair with noticeable thinning/greying.', value: 3 },
          { label: 'Highly sensitive, warm skin (frequent rashes, acne, easily sunburned); very fine, red/blonde or prematurely grey/bald hair.', value: 4 },
        ],
      },
      {
        id: 'ph_p3',
        doshaType: 'pitta',
        text: 'Temperature & Hunger (Pitta)',
        options: [
          { label: 'Prefer hot weather; slow digestion; rarely feel intense hunger.', value: 0 },
          { label: 'Moderate heat tolerance; normal appetite.', value: 1 },
          { label: 'Feel warm easily; get irritable if meals are delayed.', value: 2 },
          { label: 'Sweat easily; strong appetite; require regular meals to avoid acidity or anger.', value: 3 },
          { label: 'Intense heat intolerance; sweat heavily; sharp, intense hunger that must be satisfied immediately to prevent severe acidity/irritation.', value: 4 },
        ],
      },
      {
        id: 'ph_p4',
        doshaType: 'pitta',
        text: 'Sleep Quality (Pitta)',
        options: [
          { label: 'Deep sleep unaffected by room temperature or hunger.', value: 0 },
          { label: 'Consistent sleep, rarely wake up during the night.', value: 1 },
          { label: 'Average sleep; occasionally wake up if the room is too hot.', value: 2 },
          { label: 'Moderate sleep; wake up feeling hot or hungry, but can resume sleep after cooling down.', value: 3 },
          { label: 'Light-to-moderate sleep; frequently disrupted by night sweats, feeling hot, or midnight hunger.', value: 4 },
        ],
      },
      {
        id: 'ph_k1',
        doshaType: 'kapha',
        text: 'Frame & Weight Gain (Kapha)',
        options: [
          { label: 'Thin, bony frame; hard to gain any weight.', value: 0 },
          { label: 'Medium, balanced build; weight changes are moderate.', value: 1 },
          { label: 'Slightly heavy build; gain weight when inactive but can lose it with effort.', value: 2 },
          { label: 'Solid, broad frame; gain weight very easily and struggle to lose it.', value: 3 },
          { label: 'Very heavy, stocky, large frame; constant weight accumulation; extremely difficult to lose weight.', value: 4 },
        ],
      },
      {
        id: 'ph_k2',
        doshaType: 'kapha',
        text: 'Skin & Hair Quality (Kapha)',
        options: [
          { label: 'Very dry, rough skin; thin, sparse hair.', value: 0 },
          { label: 'Normal skin and hair with balanced oil production.', value: 1 },
          { label: 'Slightly oily skin (T-zone); moderately thick hair.', value: 2 },
          { label: 'Smooth, soft, cool skin (prone to oiliness); thick, wavy, strong hair.', value: 3 },
          { label: 'Thick, oily skin (prone to cystic acne); extremely dense, lustrous, thick hair.', value: 4 },
        ],
      },
      {
        id: 'ph_k3',
        doshaType: 'kapha',
        text: 'Digestion & Appetite (Kapha)',
        options: [
          { label: 'Cold extremities; sharp, frequent hunger; fast digestion.', value: 0 },
          { label: 'Normal body temperature; standard hunger patterns.', value: 1 },
          { label: 'Generally warm; occasionally feel heavy after eating.', value: 2 },
          { label: 'Stay warm easily; slow, sluggish digestion; can comfortably skip meals.', value: 3 },
          { label: 'Constant warmth; extremely slow digestion (food sits in stomach for hours); minimal appetite, yet still hold weight.', value: 4 },
        ],
      },
      {
        id: 'ph_k4',
        doshaType: 'kapha',
        text: 'Sleep Duration (Kapha)',
        options: [
          { label: 'Very light sleep; wake up early after 5-6 hours.', value: 0 },
          { label: 'Moderate sleep (7 hours); wake up easily with an alarm.', value: 1 },
          { label: 'Sound sleep (7-8 hours); feel slightly groggy if waking early.', value: 2 },
          { label: 'Deep sleep (8-9 hours); struggle to wake up; feel heavy in the morning.', value: 3 },
          { label: 'Extremely heavy sleep (9+ hours); nearly impossible to disturb; feel very groggy and sluggish even after long sleep.', value: 4 },
        ],
      },
    ],
  },
  {
    key: 'mental_behavioral',
    title: 'Mental and Behavioral Characteristics',
    questions: [
      {
        id: 'm_v1',
        doshaType: 'vata',
        text: 'Energy & Learning Style (Vata)',
        options: [
          { label: 'Steady energy throughout the day; learn slowly but never forget.', value: 0 },
          { label: 'Balanced energy levels; standard pace of learning and retention.', value: 1 },
          { label: 'Occasional bursts of energy; fast learner, but sometimes need a refresher to retain.', value: 2 },
          { label: 'Noticeable energy fluctuations; pick up new concepts very quickly but forget them soon after.', value: 3 },
          { label: 'Extreme energy spikes followed by sudden crashes; grasp concepts instantly but lose them almost immediately unless applied.', value: 4 },
        ],
      },
      {
        id: 'm_v2',
        doshaType: 'vata',
        text: 'Stress Response & Mood (Vata)',
        options: [
          { label: 'Calm, unbothered, and emotionally stable under pressure; slow to anger or worry.', value: 0 },
          { label: 'Generally stable; feel minor worry but resolve it quickly.', value: 1 },
          { label: 'Moody at times; feel anxious under heavy pressure.', value: 2 },
          { label: 'Highly sensitive; respond to stress with worry, anxiety, fear, or feeling overwhelmed.', value: 3 },
          { label: 'Prone to extreme anxiety, panic, or racing thoughts under stress; mood swings are frequent and intense.', value: 4 },
        ],
      },
      {
        id: 'm_v3',
        doshaType: 'vata',
        text: 'Decision-Making (Vata)',
        options: [
          { label: 'Take my time to decide; once a decision is made, I almost never change my mind.', value: 0 },
          { label: 'Moderate decision-maker; standard deliberation and consistency.', value: 1 },
          { label: 'Feel hesitant; might change my mind once or twice on important matters.', value: 2 },
          { label: 'Indecisive; frequently change opinions and struggle to stick to a choice.', value: 3 },
          { label: 'Constant second-guessing and high indecisiveness; change my mind constantly and find it very difficult to make any firm decision.', value: 4 },
        ],
      },
      {
        id: 'm_p1',
        doshaType: 'pitta',
        text: 'Focus & Memory (Pitta)',
        options: [
          { label: 'Dreamy, easily distracted focus; remember things only through emotional association.', value: 0 },
          { label: 'General focus; normal memory retention.', value: 1 },
          { label: 'Fairly focused; remember details clearly when interested.', value: 2 },
          { label: 'Highly focused, sharp attention span; logical and analytical memory.', value: 3 },
          { label: 'Hyper-focused, laser-like concentration; extremely sharp, detail-oriented memory, and highly analytical.', value: 4 },
        ],
      },
      {
        id: 'm_p2',
        doshaType: 'pitta',
        text: 'Stress Response (Pitta)',
        options: [
          { label: 'Withdraw, stay quiet, or remain peaceful when stressed.', value: 0 },
          { label: 'Occasionally annoyed, but usually keep my cool.', value: 1 },
          { label: 'Impatient or critical under moderate pressure.', value: 2 },
          { label: 'Easily angered, irritable, or impatient; react defensively under stress.', value: 3 },
          { label: 'Explosive anger, severe impatience, or highly critical/confrontational behavior under pressure.', value: 4 },
        ],
      },
      {
        id: 'm_p3',
        doshaType: 'pitta',
        text: 'Decision-Making & Leadership (Pitta)',
        options: [
          { label: 'Prefer to follow; avoid leadership roles and dislike taking charge.', value: 0 },
          { label: 'Comfortable following; lead only when specifically asked.', value: 1 },
          { label: 'Decisive; comfortable sharing opinions and stepping up occasionally.', value: 2 },
          { label: 'Quick and confident decision-maker; naturally take charge and prefer to lead.', value: 3 },
          { label: 'Highly assertive and competitive; make decisions instantly and command leadership roles aggressively.', value: 4 },
        ],
      },
      {
        id: 'm_k1',
        doshaType: 'kapha',
        text: 'Energy & Retention (Kapha)',
        options: [
          { label: 'Hyperactive, high-energy spikes; forget things almost instantly.', value: 0 },
          { label: 'Good physical stamina; moderate retention.', value: 1 },
          { label: 'Steady energy; remember details long-term with minor effort.', value: 2 },
          { label: 'Very steady, enduring stamina; learn slowly but have excellent long-term memory retention.', value: 3 },
          { label: 'Immense physical endurance but slow/lethargic start; learn very slowly but possess a near-permanent, photographic long-term memory.', value: 4 },
        ],
      },
      {
        id: 'm_k2',
        doshaType: 'kapha',
        text: 'Stress Response (Kapha)',
        options: [
          { label: 'React with immediate anxiety, worry, or sharp anger when stressed.', value: 0 },
          { label: 'Mildly upset, but let go of stress quickly.', value: 1 },
          { label: 'Withdraw or seek comfort food under pressure.', value: 2 },
          { label: 'Avoid confrontation; react to stress by withdrawing, feeling low-energy, or holding onto things.', value: 3 },
          { label: 'Complete emotional shutdown, deep lethargy, depression, or heavy attachment/stubbornness under stress.', value: 4 },
        ],
      },
      {
        id: 'm_k3',
        doshaType: 'kapha',
        text: 'Decision-Making Style (Kapha)',
        options: [
          { label: 'Change decisions constantly; highly spontaneous.', value: 0 },
          { label: 'Moderate speed of decision-making; open to change.', value: 1 },
          { label: 'Take a while to make up my mind, but open to logical adjustments.', value: 2 },
          { label: 'Very deliberate and slow to decide; extremely resistant to changing my mind once decided.', value: 3 },
          { label: 'Extremely slow, passive decision-making; absolute resistance to any change once a path is set.', value: 4 },
        ],
      },
    ],
  },
  {
    key: 'lifestyle',
    title: 'Lifestyle Indicators',
    questions: [
      {
        id: 'l_v1',
        doshaType: 'vata',
        text: 'Activity Preference (Vata)',
        options: [
          { label: 'Prefer highly structured, calm, low-intensity, or repetitive physical movements.', value: 0 },
          { label: 'Enjoy moderate activity; standard workouts or sports.', value: 1 },
          { label: 'Enjoy active movement; get slightly restless with too much stillness.', value: 2 },
          { label: 'Prefer highly active, fast-paced, and varied/spontaneous workouts.', value: 3 },
          { label: 'Constantly on the move; crave change and feel intensely restless or bored with any repetitive routine or slow activity.', value: 4 },
        ],
      },
      {
        id: 'l_v2',
        doshaType: 'vata',
        text: 'Food Craving Style (Vata)',
        options: [
          { label: 'Prefer cold, bitter, dry, or light salads and raw foods.', value: 0 },
          { label: 'Enjoy standard warm meals; no intense texture cravings.', value: 1 },
          { label: 'Sometimes crave heavy comfort foods when feeling tired.', value: 2 },
          { label: 'Frequently crave warm, sweet, oily, or well-cooked warm dishes, especially when stressed.', value: 3 },
          { label: 'Strong, persistent cravings for warm, heavy, sweet, sour, and oily foods; dry/cold food makes me feel anxious or bloated.', value: 4 },
        ],
      },
      {
        id: 'l_v3',
        doshaType: 'vata',
        text: 'Daily Routine Pattern (Vata)',
        options: [
          { label: 'Extremely strict, clockwork schedule for sleeping and eating.', value: 0 },
          { label: 'Moderate consistency; sleep and meal times are generally stable.', value: 1 },
          { label: 'Occasional shifts in routine due to travel or work.', value: 2 },
          { label: 'Irregular daily schedule; meal times and sleeping hours fluctuate from day to day.', value: 3 },
          { label: 'Highly chaotic, unpredictable routine; eating and sleeping times vary constantly, and I struggle with fixed schedules.', value: 4 },
        ],
      },
      {
        id: 'l_p1',
        doshaType: 'pitta',
        text: 'Activity Preference (Pitta)',
        options: [
          { label: 'Dislike competition; prefer peaceful, low-effort, or slow workouts.', value: 0 },
          { label: 'Enjoy casual exercises and friendly, non-competitive games.', value: 1 },
          { label: 'Moderately competitive; enjoy goal-setting in workouts.', value: 2 },
          { label: 'Highly competitive, structured, and target-driven physical workouts or sports.', value: 3 },
          { label: 'Intense competitor; thrive on high-intensity, goal-oriented, or rival-based challenges; pushing to my limits is essential.', value: 4 },
        ],
      },
      {
        id: 'l_p2',
        doshaType: 'pitta',
        text: 'Food Craving Style (Pitta)',
        options: [
          { label: 'Prefer hot, spicy, sour, or highly salted foods.', value: 0 },
          { label: 'Normal tolerance; no specific flavor cravings.', value: 1 },
          { label: 'Occasionally crave cold desserts or refreshing drinks.', value: 2 },
          { label: 'Frequently crave cold drinks, ice creams, sweet fruits, and mild/cool foods to soothe body heat.', value: 3 },
          { label: 'Intense, urgent cravings for cold, sweet, bitter, and refreshing items; hot spicy food makes me feel instantly hot and irritable.', value: 4 },
        ],
      },
      {
        id: 'l_p3',
        doshaType: 'pitta',
        text: 'Daily Punctuality & Routine (Pitta)',
        options: [
          { label: 'Highly spontaneous; dislike schedules and run late frequently.', value: 0 },
          { label: 'Generally on time; flexible with schedules.', value: 1 },
          { label: 'Organized; stick to schedule most of the time.', value: 2 },
          { label: 'Disciplined and punctual; schedule meals and meetings with high precision.', value: 3 },
          { label: 'Obsessively structured and punctual; feel highly stressed or irritable if meals are delayed or if someone else is late.', value: 4 },
        ],
      },
      {
        id: 'l_k1',
        doshaType: 'kapha',
        text: 'Activity Motivation (Kapha)',
        options: [
          { label: 'Restless and hyperactive; find it impossible to stay still or relax.', value: 0 },
          { label: 'Keep an active lifestyle naturally; standard exercise routine.', value: 1 },
          { label: 'Enjoy calm workouts like walking; need a minor push to exercise.', value: 2 },
          { label: 'Highly prefer calm, sedentary, or slow movements; need strong external motivation to start exercising.', value: 3 },
          { label: 'Extremely sedentary; strong inertia; find it very difficult to start physical exercises and prefer complete rest or sitting.', value: 4 },
        ],
      },
      {
        id: 'l_k2',
        doshaType: 'kapha',
        text: 'Comfort Food Craving (Kapha)',
        options: [
          { label: 'Prefer light, bitter, or dry foods; avoid heavy, sweet things.', value: 0 },
          { label: 'Balanced diet; rarely seek emotional comfort foods.', value: 1 },
          { label: 'Sometimes crave sweets or carbohydrates when bored.', value: 2 },
          { label: 'Frequently crave sweet, heavy, dairy, or rich oily comfort foods when feeling emotional.', value: 3 },
          { label: 'Powerful, constant cravings for heavy, sweet, sticky, and dairy items (chocolates, cakes, cheeses); eat to seek comfort or emotional stability.', value: 4 },
        ],
      },
      {
        id: 'l_k3',
        doshaType: 'kapha',
        text: 'Daily Routine Adaptability (Kapha)',
        options: [
          { label: 'Constantly changing routines; hate doing the same thing twice.', value: 0 },
          { label: 'Flexible; adjust routines easily based on external factors.', value: 1 },
          { label: 'Prefer a steady routine but can adapt with minor discomfort.', value: 2 },
          { label: 'Deeply attached to a set routine; resist changes and prefer repeating the same structure.', value: 3 },
          { label: 'Complete resistance to change; stick strictly to the exact same daily structure for years; changing my routine causes deep mental stress.', value: 4 },
        ],
      },
    ],
  },
];

export default function WellnessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<DoshaResult | null>(null);

  // Quiz state (3 steps matching DoshaAssessmentQuiz.jsx)
  const [inQuiz, setInQuiz] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    loadExistingAssessment();
  }, []);

  const loadExistingAssessment = async () => {
    try {
      const assessment = await patientApi.getDoshaAssessment();
      setResult(assessment);
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (questionId: string, value: number) => {
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const computeAndSaveResult = async (answers: Record<string, number>) => {
    setSubmitting(true);
    let vataScore = 0;
    let pittaScore = 0;
    let kaphaScore = 0;

    const allQuestions = CATEGORIES.flatMap((cat) =>
      cat.questions.map((q) => ({ ...q, categoryKey: cat.key }))
    );

    allQuestions.forEach((q) => {
      const val = answers[q.id] ?? 0;
      if (q.doshaType === 'vata') vataScore += val;
      if (q.doshaType === 'pitta') pittaScore += val;
      if (q.doshaType === 'kapha') kaphaScore += val;
    });

    const maxScorePerDosha = 10 * 4;
    const vataPct = Math.round((vataScore / maxScorePerDosha) * 100);
    const pittaPct = Math.round((pittaScore / maxScorePerDosha) * 100);
    const kaphaPct = Math.round((kaphaScore / maxScorePerDosha) * 100);

    let dominant: DoshaResult['dominantDosha'] = 'Vata';
    if (vataPct >= pittaPct && vataPct >= kaphaPct) dominant = 'Vata';
    else if (pittaPct >= vataPct && pittaPct >= kaphaPct) dominant = 'Pitta';
    else dominant = 'Kapha';

    const scoreEntries = [
      { key: 'VATA' as const, label: 'Vata' as const, val: vataPct },
      { key: 'PITTA' as const, label: 'Pitta' as const, val: pittaPct },
      { key: 'KAPHA' as const, label: 'Kapha' as const, val: kaphaPct },
    ].sort((a, b) => b.val - a.val);

    if (scoreEntries[0].val - scoreEntries[1].val <= 10) {
      const pair = [scoreEntries[0].label, scoreEntries[1].label];
      if (pair.includes('Vata') && pair.includes('Pitta')) dominant = 'Vata-Pitta';
      else if (pair.includes('Pitta') && pair.includes('Kapha')) dominant = 'Pitta-Kapha';
      else if (pair.includes('Vata') && pair.includes('Kapha')) dominant = 'Vata-Kapha';
    }

    const primaryKey = scoreEntries[0].key;
    const secondaryKey = scoreEntries[0].val - scoreEntries[1].val <= 15 ? scoreEntries[1].key : null;

    const computedResult: DoshaResult = {
      dominantDosha: dominant,
      scores: { vata: vataPct, pitta: pittaPct, kapha: kaphaPct },
      description: DOSHA_PROFILES[primaryKey].explanation,
      dietRecommendations: getDietPlan(dominant),
      lifestyleTips: DOSHA_PROFILES[primaryKey].lifestyleRecommendations,
      recommendedHerbs: getHerbs(dominant),
      primaryDosha: primaryKey,
      secondaryDosha: secondaryKey,
      doshaProfile: {
        primary: DOSHA_PROFILES[primaryKey],
        secondary: secondaryKey ? DOSHA_PROFILES[secondaryKey] : null,
      },
    };

    const responses = allQuestions.map((q) => ({
      questionId: q.id,
      category: q.categoryKey,
      doshaType: q.doshaType,
      score: answers[q.id] ?? 0,
    }));

    try {
      await patientApi.submitDoshaAssessment({
        responses,
      });
      const fresh = await patientApi.getDoshaAssessment();
      if (fresh) {
        setResult(fresh);
        setInQuiz(false);
        setSubmitting(false);
        return;
      }
    } catch {
      // Best-effort backend save
    }

    setResult(computedResult);
    setInQuiz(false);
    setSubmitting(false);
  };

  const restartQuiz = () => {
    setSelectedAnswers({});
    setStepIndex(0);
    setInQuiz(true);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const currentCategory = CATEGORIES[stepIndex];
  const isLastStep = stepIndex === CATEGORIES.length - 1;
  const currentStepAnswered = currentCategory.questions.every(
    (q) => selectedAnswers[q.id] !== undefined
  );
  const progressPct = Math.round(((stepIndex + 1) / CATEGORIES.length) * 100);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.olive} />
          <Text style={styles.loadingText}>Loading Ayurvedic profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t('wellness.title')}</Text>
          <Text style={styles.headerSubtitle}>
            {t('wellness.subtitle')}
          </Text>
        </View>

        {/* Full Prescription & Wellness Hub CTA */}
        <TouchableOpacity
          style={styles.pwBanner}
          activeOpacity={0.86}
          onPress={() => router.push('/(patient)/prescription-wellness' as any)}
        >
          <View style={styles.pwBannerIcon}>
            <Salad size={22} color={Colors.oliveAction} />
          </View>
          <View style={styles.pwBannerContent}>
            <Text style={styles.pwBannerTitle}>Prescription & Wellness Hub</Text>
            <Text style={styles.pwBannerDesc}>
              7-day Weekly Meal Planner, Yoga videos, prescribed medicines & doctor plan requests
            </Text>
          </View>
          <ArrowRight size={18} color={Colors.oliveDeep} />
        </TouchableOpacity>

        {/* ─── QUIZ IN PROGRESS (3 Steps matching website) ──────────────────── */}
        {inQuiz && (
          <View style={styles.quizCard}>
            <View style={styles.progressContainer}>
              <View style={[styles.progressBar, { width: `${progressPct}%` }]} />
            </View>
            <View style={styles.progressHeader}>
              <Text style={styles.categoryBadge}>
                Step {stepIndex + 1} of {CATEGORIES.length}
              </Text>
              <Text style={styles.questionCounter}>
                {currentCategory.questions.filter((q) => selectedAnswers[q.id] !== undefined).length} / {currentCategory.questions.length} answered
              </Text>
            </View>

            <Text style={styles.questionText}>{currentCategory.title}</Text>

            <View style={{ gap: 22 }}>
              {currentCategory.questions.map((q, qIdx) => (
                <View key={q.id} style={{ gap: 10 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: Colors.inkStrong, lineHeight: 21 }}>
                    Q{qIdx + 1}. {q.text}
                  </Text>
                  <View style={styles.optionsList}>
                    {q.options.map((opt) => {
                      const isSelected = selectedAnswers[q.id] === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.value}
                          style={[
                            styles.optionButton,
                            isSelected && {
                              borderColor: Colors.oliveAction,
                              backgroundColor: Colors.sagePale,
                            },
                          ]}
                          onPress={() => handleSelectOption(q.id, opt.value)}
                          activeOpacity={0.75}
                          disabled={submitting}
                        >
                          <View
                            style={[
                              styles.optionRadio,
                              !isSelected && {
                                backgroundColor: 'transparent',
                                borderWidth: 1.5,
                                borderColor: Colors.oliveAction,
                              },
                            ]}
                          >
                            {isSelected ? <CheckCircle2 size={16} color={Colors.cream} /> : null}
                          </View>
                          <Text style={styles.optionText}>{opt.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, gap: 12 }}>
              <TouchableOpacity
                style={[styles.retakeBtn, { marginTop: 0, flex: 1, justifyContent: 'center' }]}
                onPress={() => {
                  if (stepIndex > 0) {
                    setStepIndex((s) => s - 1);
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  } else if (result) {
                    setInQuiz(false);
                  } else {
                    setInQuiz(false);
                  }
                }}
                activeOpacity={0.75}
                disabled={submitting}
              >
                <Text style={styles.retakeBtnText}>
                  {stepIndex > 0 ? '← Back' : 'Cancel'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.retakeBtn,
                  {
                    marginTop: 0,
                    flex: 1,
                    justifyContent: 'center',
                    backgroundColor: currentStepAnswered ? Colors.oliveAction : '#d8d2c5',
                    borderColor: currentStepAnswered ? Colors.oliveAction : '#d8d2c5',
                  },
                ]}
                onPress={() => {
                  if (!currentStepAnswered) return;
                  if (!isLastStep) {
                    setStepIndex((s) => s + 1);
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  } else {
                    computeAndSaveResult(selectedAnswers);
                  }
                }}
                activeOpacity={0.8}
                disabled={!currentStepAnswered || submitting}
              >
                <Text style={[styles.retakeBtnText, { color: Colors.cream }]}>
                  {submitting ? 'Submitting...' : isLastStep ? 'Submit Assessment' : 'Continue →'}
                </Text>
              </TouchableOpacity>
            </View>

            {submitting && (
              <View style={styles.calculatingRow}>
                <ActivityIndicator size="small" color={Colors.olive} />
                <Text style={styles.calculatingText}>Analyzing your Dosha constitution...</Text>
              </View>
            )}
          </View>
        )}

        {/* ─── RESULT VIEW ─────────────────────────────────────────────────── */}
        {!inQuiz && result && (() => {
          const primaryKey = (
            result.primaryDosha ||
            result.dominantDosha?.split('-')[0] ||
            'VATA'
          ).toUpperCase() as keyof typeof DOSHA_PROFILES;
          const secondaryRaw =
            result.secondaryDosha ||
            (result.dominantDosha?.includes('-') ? result.dominantDosha.split('-')[1] : null);
          const secondaryKey = secondaryRaw
            ? (secondaryRaw.toUpperCase() as keyof typeof DOSHA_PROFILES)
            : null;

          const primaryInfo =
            result.doshaProfile?.primary || DOSHA_PROFILES[primaryKey] || DOSHA_PROFILES.VATA;
          const secondaryInfo =
            secondaryKey
              ? result.doshaProfile?.secondary || DOSHA_PROFILES[secondaryKey]
              : null;

          const primaryHeading = secondaryKey
            ? `Primary — ${primaryInfo.title} (${primaryInfo.element})`
            : `${primaryInfo.title} (${primaryInfo.element})`;
          const secondaryHeading = secondaryInfo
            ? `Secondary — ${secondaryInfo.title} (${secondaryInfo.element})`
            : '';

          const thirdStatusText = result.thirdDoshaStatus
            ? THIRD_DOSHA_STATUS_LABELS[result.thirdDoshaStatus] ||
              result.thirdDoshaStatus.toLowerCase()
            : null;

          return (
            <View style={styles.prakritiResultCard}>
              <Text style={styles.prakritiResultTitle}>Your Prakriti assessment result</Text>

              {/* Primary / Secondary Badges */}
              <View style={styles.doshaBadgesRow}>
                <View style={styles.primaryBadge}>
                  <Text style={styles.primaryBadgeText}>Primary: {primaryKey}</Text>
                </View>
                {secondaryKey ? (
                  <View style={styles.secondaryBadge}>
                    <Text style={styles.secondaryBadgeText}>Secondary: {secondaryKey}</Text>
                  </View>
                ) : null}
              </View>

              {/* Compact Dosha Score Bars */}
              <View style={styles.meterContainer}>
                <View style={styles.meterRow}>
                  <View style={styles.meterLabelWrap}>
                    <Wind size={14} color="#0288d1" />
                    <Text style={styles.meterName}>Vata (Air & Space)</Text>
                  </View>
                  <Text style={styles.meterVal}>{result.scores.vata}%</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[styles.fill, { width: `${result.scores.vata}%`, backgroundColor: '#0288d1' }]}
                  />
                </View>

                <View style={styles.meterRow}>
                  <View style={styles.meterLabelWrap}>
                    <Flame size={14} color="#e65100" />
                    <Text style={styles.meterName}>Pitta (Fire & Water)</Text>
                  </View>
                  <Text style={styles.meterVal}>{result.scores.pitta}%</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[styles.fill, { width: `${result.scores.pitta}%`, backgroundColor: '#e65100' }]}
                  />
                </View>

                <View style={styles.meterRow}>
                  <View style={styles.meterLabelWrap}>
                    <Moon size={14} color="#2e7d32" />
                    <Text style={styles.meterName}>Kapha (Earth & Water)</Text>
                  </View>
                  <Text style={styles.meterVal}>{result.scores.kapha}%</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[styles.fill, { width: `${result.scores.kapha}%`, backgroundColor: '#2e7d32' }]}
                  />
                </View>
              </View>

              {/* Primary Dosha Detail */}
              <DoshaDetailSection heading={primaryHeading} info={primaryInfo} />

              {/* Secondary Dosha Detail */}
              {secondaryInfo ? (
                <DoshaDetailSection
                  heading={secondaryHeading}
                  info={secondaryInfo}
                  withTopBorder
                />
              ) : null}

              {/* Remaining Dosha Note */}
              {thirdStatusText ? (
                <Text style={styles.remainingDoshaText}>
                  Your remaining dosha is {thirdStatusText}.
                </Text>
              ) : null}

              {/* Retake Button */}
              <TouchableOpacity style={styles.retakeBtn} onPress={restartQuiz} activeOpacity={0.8}>
                <RotateCcw size={15} color={Colors.oliveDeep} />
                <Text style={styles.retakeBtnText}>Retake assessment</Text>
              </TouchableOpacity>
            </View>
          );
        })()}

        {/* ─── INITIAL UNASSESSED PROMPT ───────────────────────────────────── */}
        {!inQuiz && !result && (
          <View style={styles.introCard}>
            <View style={styles.introBadge}>
              <Sparkles size={36} color={Colors.turmericGold} />
            </View>
            <Text style={styles.introTitle}>Discover Your Ayurvedic Constitution</Text>
            <Text style={styles.introDesc}>
              In Ayurveda, every person has a unique bio-energy balance known as Prakriti (Vata, Pitta, and Kapha). Taking this 2-minute clinical assessment unlocks personalized diet charts, yoga routines, and botanical recommendations.
            </Text>

            <Button
              title="Start Assessment (3 Steps)"
              onPress={restartQuiz}
              size="lg"
              style={styles.startBtn}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Website-Aligned Prakriti Detail Profiles ───────────────────────────────
const THIRD_DOSHA_STATUS_LABELS: Record<string, string> = {
  Balanced: 'in balance',
  Low: 'low relative to your other doshas',
  Elevated: 'somewhat elevated alongside your dominant dosha',
};

const DOSHA_PROFILES: Record<'VATA' | 'PITTA' | 'KAPHA', DoshaDetailProfile> = {
  VATA: {
    title: 'Vata',
    element: 'Air & Space',
    explanation:
      'Vata governs movement, breathing, circulation, and the nervous system. It is the driving force behind all bodily activity.',
    characteristics: [
      'Thin or light body frame, tends to lose weight easily',
      'Dry skin and hair',
      'Cold hands and feet, prefers warmth',
      'Variable appetite and digestion',
      'Light or interrupted sleep',
      'Quick thinker, learns fast but forgets fast',
      'Enthusiastic and creative, but prone to anxiety when imbalanced',
    ],
    possibleImbalances: [
      'Anxiety, restlessness, or racing thoughts',
      'Irregular digestion, bloating, gas, constipation',
      'Dry skin, joint discomfort',
      'Disturbed or insufficient sleep',
      'Fatigue from overexertion',
    ],
    lifestyleRecommendations: [
      'Keep a regular daily routine, especially meal and sleep timings',
      'Favor warm, cooked, moist, and lightly oiled foods',
      'Stay warm; avoid excess cold, wind, and dry environments',
      'Practice calming routines -- gentle yoga, meditation, warm oil self-massage',
      'Avoid excessive fasting, overstimulation, and irregular schedules',
    ],
  },
  PITTA: {
    title: 'Pitta',
    element: 'Fire & Water',
    explanation:
      'Pitta governs digestion, metabolism, and transformation -- including how the body processes food and how the mind processes information.',
    characteristics: [
      'Medium, athletic build',
      'Warm body, sweats easily',
      'Sharp appetite, strong digestion',
      'Sensitive or rash-prone skin',
      'Sharp intellect, good focus, natural leader',
      'Ambitious and competitive, can become irritable under stress',
    ],
    possibleImbalances: [
      'Acidity, heartburn, or excess body heat',
      'Skin irritation, rashes, or inflammation',
      'Irritability, anger, or impatience',
      'Excessive hunger or overeating when stressed',
    ],
    lifestyleRecommendations: [
      'Favor cooling, mildly spiced, and hydrating foods',
      'Avoid excessive heat, sun exposure, and skipping meals',
      'Build in downtime -- avoid overworking or overscheduling',
      'Practice moderation; avoid excess alcohol, caffeine, and fried food',
      'Cooling activities like swimming or evening walks help balance excess heat',
    ],
  },
  KAPHA: {
    title: 'Kapha',
    element: 'Earth & Water',
    explanation:
      'Kapha governs structure, stability, and lubrication in the body. It provides strength, immunity, and emotional calm.',
    characteristics: [
      'Solid, well-built body frame, gains weight easily',
      'Smooth, soft, slightly oily skin',
      'Thick hair',
      'Slow but steady digestion',
      'Calm, steady, and affectionate temperament',
      'Deep sleeper, good stamina, resistant to sudden change',
    ],
    possibleImbalances: [
      'Weight gain, sluggish digestion',
      'Lethargy, low motivation, oversleeping',
      'Congestion or heaviness',
      'Attachment or resistance to change',
    ],
    lifestyleRecommendations: [
      'Favor light, warm, and spiced foods; minimize heavy, oily, sugary foods',
      'Stay physically active -- regular vigorous exercise is important',
      'Avoid daytime sleeping and excessive rest',
      'Seek variety and stimulation to counter inertia',
      'Wake early and keep an energizing morning routine',
    ],
  },
};

function DoshaDetailSection({
  heading,
  info,
  withTopBorder = false,
}: {
  heading: string;
  info: DoshaDetailProfile;
  withTopBorder?: boolean;
}) {
  const renderList = (label: string, items: string[]) => (
    <View style={styles.doshaListBlock}>
      <Text style={styles.doshaSubHeading}>{label}</Text>
      {(items || []).map((item, idx) => (
        <View key={idx} style={styles.doshaBulletRow}>
          <View style={styles.doshaBulletDot} />
          <Text style={styles.doshaBulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View style={[styles.doshaSection, withTopBorder && styles.doshaSectionBorder]}>
      <Text style={styles.doshaSectionHeading}>{heading}</Text>
      <Text style={styles.doshaSectionExplanation}>{info.explanation}</Text>
      {renderList('CHARACTERISTICS', info.characteristics)}
      {renderList('WHEN OUT OF BALANCE', info.possibleImbalances)}
      {renderList('LIFESTYLE RECOMMENDATIONS', info.lifestyleRecommendations)}
    </View>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getDoshaDescription(dominant: string): string {
  if (dominant.includes('Vata')) {
    return 'Governed by Air and Space. Vata embodies movement, creativity, agility, and enthusiasm. When balanced, you are energetic and intuitive; when imbalanced, you may experience anxiety, dry skin, and irregular digestion.';
  }
  if (dominant.includes('Pitta')) {
    return 'Governed by Fire and Water. Pitta governs transformation, digestion, and metabolism. When balanced, you have sharp intelligence, great leadership, and steady hunger; when imbalanced, you are prone to acidity and irritability.';
  }
  return 'Governed by Earth and Water. Kapha represents structure, lubrication, and endurance. When balanced, you possess calm patience, deep loyalty, and great stamina; when imbalanced, you may lean toward lethargy and sluggish digestion.';
}

function getDietPlan(dominant: string) {
  if (dominant.includes('Vata')) {
    return {
      favor: [
        'Warm, freshly cooked nourishing soups, stews, and porridges',
        'Healthy fats: Ghee, cold-pressed sesame oil, and olive oil',
        'Sweet, ripe fruits: Bananas, avocados, soaked dates, and figs',
        'Warming spices: Fresh ginger, cinnamon, cumin, and cardamom',
      ],
      avoid: [
        'Raw, cold salads and iced carbonated beverages',
        'Dry crackers, popcorn, and astringent raw beans',
        'Excessive caffeine and irregular meal times',
      ],
    };
  }
  if (dominant.includes('Pitta')) {
    return {
      favor: [
        'Cooling, sweet, and naturally bitter foods',
        'Coconut water, fresh mint tea, sweet seasonal fruits',
        'Clarified butter (Ghee), basmati rice, soaked almonds',
        'Cooling herbs: Coriander seeds, fennel, cilantro, and licorice',
      ],
      avoid: [
        'Pungent, extremely spicy, sour, and fermented foods',
        'Excessive red chilies, mustard, vinegar, and fried foods',
        'Coffee, alcohol, and dining in heated stressful settings',
      ],
    };
  }
  return {
    favor: [
      'Warm, light, dry, and stimulating vegetable preparations',
      'Whole ancient grains: Barley, millet, quinoa, and buckwheat',
      'Pungent digestive spices: Black pepper, ginger, turmeric, clove',
      'Astringent legumes: Moong dal, lentils, and steamed greens',
    ],
    avoid: [
      'Heavy dairy, cheeses, and ice creams',
      'Oily, deep-fried snacks and refined white sugars',
      'Cold left-overs, excess salt, and daytime sleeping',
    ],
  };
}

function getLifestyleTips(dominant: string): string[] {
  if (dominant.includes('Vata')) {
    return [
      'Establish a grounded daily rhythm (Abhyanga warm oil self-massage before bath)',
      'Keep your body warm, especially feet, lower back, and ears',
      'Gentle yoga: Slow Hatha flows, grounding mountain pose, and deep Nadi Shodhana breathing',
      'Sleep by 10:00 PM to protect your nervous system',
    ];
  }
  if (dominant.includes('Pitta')) {
    return [
      'Avoid midday intense sun exposure; take evening moonlight walks',
      'Cultivate moderation and take breaks from competitive environments',
      'Cooling yoga: Moon salutations (Chandra Namaskar) and Sheetali Pranayama',
      'Diffuse cooling essential oils like rose, sandalwood, and vetiver',
    ];
  }
  return [
    'Engage in brisk, vigorous daily cardio or dynamic Surya Namaskar',
    'Rise early before sunrise (by 6:00 AM) to dispel mental heaviness',
    'Dry brush your skin (Garshana) to stimulate lymphatic flow',
    'Keep your surroundings bright, warm, and actively stimulating',
  ];
}

function getHerbs(dominant: string): string[] {
  if (dominant.includes('Vata')) {
    return ['Ashwagandha (Strength)', 'Brahmi (Calm Mind)', 'Triphala (Digestion)', 'Shatavari (Vitality)'];
  }
  if (dominant.includes('Pitta')) {
    return ['Amla / Amalaki (Cooling Vitamin C)', 'Guduchi (Immunity)', 'Shatavari (Digestive Soothing)', 'Neem (Purification)'];
  }
  return ['Trikatu (Digestive Fire)', 'Tulsi / Holy Basil (Respiratory)', 'Guggulu (Metabolism)', 'Punarnava (Fluid Balance)'];
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.cream,
  },
  container: {
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 24 : 10,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.inkMuted,
    marginTop: 4,
  },
  pwBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.creamTint,
    borderRadius: 18,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  pwBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pwBannerContent: {
    flex: 1,
  },
  pwBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.oliveDeep,
    marginBottom: 2,
  },
  pwBannerDesc: {
    fontSize: 11,
    color: Colors.inkMuted,
    lineHeight: 16,
  },
  introCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  introBadge: {
    width: 72,
    height: 72,
    borderRadius: 26,
    backgroundColor: '#fff8e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  introTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.inkStrong,
    textAlign: 'center',
    marginBottom: 10,
  },
  introDesc: {
    fontSize: 13,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  startBtn: {
    width: '100%',
  },
  quizCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#eee9dd',
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: Colors.oliveAction,
    borderRadius: 3,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  categoryBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.oliveDeep,
    backgroundColor: Colors.sagePale,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  questionCounter: {
    fontSize: 12,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  questionText: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.inkStrong,
    lineHeight: 24,
    marginBottom: 20,
  },
  optionsList: {
    gap: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#faf7f2',
    borderWidth: 1.5,
    borderColor: '#e8e2d5',
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  optionRadio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.oliveAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetter: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.cream,
  },
  optionText: {
    flex: 1,
    fontSize: 13,
    color: Colors.inkStrong,
    fontWeight: '500',
    lineHeight: 18,
  },
  calculatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 20,
  },
  calculatingText: {
    fontSize: 13,
    color: Colors.oliveDeep,
    fontWeight: '600',
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
    marginBottom: 16,
  },
  doshaBadgeWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#fff8e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dominantTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.oliveDeep,
    marginBottom: 8,
  },
  doshaDescription: {
    fontSize: 13,
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  meterContainer: {
    width: '100%',
    gap: 10,
  },
  meterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meterLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  meterName: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkStrong,
  },
  meterVal: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.oliveDeep,
  },
  track: {
    height: 8,
    backgroundColor: '#eee9dd',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  guideCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  guideTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.inkStrong,
  },
  subListHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginBottom: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    color: Colors.inkMuted,
    lineHeight: 17,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.olive,
    marginTop: 6,
  },
  herbsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  herbChip: {
    backgroundColor: Colors.sagePale,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  herbText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.sagePale,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 6,
    marginBottom: 20,
  },
  retakeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: Colors.inkMuted,
  },
  prakritiResultCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    marginBottom: 20,
  },
  prakritiResultTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.inkStrong,
    marginBottom: 12,
  },
  doshaBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  primaryBadge: {
    backgroundColor: Colors.oliveAction,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  primaryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryBadge: {
    backgroundColor: Colors.sagePale,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  secondaryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.oliveDeep,
  },
  doshaSection: {
    marginTop: 18,
  },
  doshaSectionBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 16,
  },
  doshaSectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.inkStrong,
    marginBottom: 6,
  },
  doshaSectionExplanation: {
    fontSize: 13,
    color: Colors.inkMuted,
    lineHeight: 19,
    marginBottom: 14,
  },
  doshaListBlock: {
    marginBottom: 12,
  },
  doshaSubHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: Colors.inkMuted,
    marginBottom: 8,
  },
  doshaBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
    paddingLeft: 4,
  },
  doshaBulletDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.inkStrong,
    marginTop: 6,
  },
  doshaBulletText: {
    flex: 1,
    fontSize: 13,
    color: Colors.inkStrong,
    lineHeight: 19,
  },
  remainingDoshaText: {
    fontSize: 13,
    color: Colors.inkMuted,
    marginTop: 6,
    marginBottom: 10,
  },
});
