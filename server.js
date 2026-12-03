// server.js — EduFlow API Server
const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const { User, StudentProfile, UserProgress, Streak, Notification, DB, aiEngine } = require('./models/domain');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname + '/../../frontend/public'));

// ─── AUTH / USERS ──────────────────────────────────────────────────────────────

app.post('/api/register', (req, res) => {
  const { name, email, password, interests = [], goals = [], learningStyle = 'visual' } = req.body;
  if (DB.users.find(u => u.email === email))
    return res.status(400).json({ error: 'Email já cadastrado' });

  const user = new User({ name, email, password });
  const profile = new StudentProfile({ userId: user.id, interests, goals, learningStyle });
  const streak = new Streak(user.id);
  streak.updateStreak();

  DB.users.push(user);
  DB.profiles.push(profile);
  DB.streaks.push(streak);

  const notif = new Notification({ userId: user.id, type: 'suggestion', message: `Bem-vindo ao EduFlow, ${name}! 🎉 Comece sua primeira trilha.` });
  DB.notifications.push(notif);

  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, profile });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = DB.users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });

  const profile = DB.profiles.find(p => p.userId === user.id);
  const streak = DB.streaks.find(s => s.userId === user.id);
  if (streak) { streak.updateStreak(); }

  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, profile, streak });
});

// ─── DASHBOARD ─────────────────────────────────────────────────────────────────

app.get('/api/dashboard/:userId', (req, res) => {
  const { userId } = req.params;
  const profile = DB.profiles.find(p => p.userId === userId);
  const streak = DB.streaks.find(s => s.userId === userId);
  const progress = DB.progress.filter(p => p.userId === userId);
  const notifications = DB.notifications.filter(n => n.userId === userId && !n.read);

  const totalXP = progress.reduce((sum, p) => sum + p.xp, 0);
  const level = Math.floor(totalXP / 200) + 1;
  const xpToNext = (level * 200) - totalXP;

  res.json({ profile, streak, totalXP, level, xpToNext, unreadNotifications: notifications.length, notifications });
});

// ─── AI RECOMMENDATIONS ────────────────────────────────────────────────────────

app.get('/api/recommend/careers/:userId', (req, res) => {
  const profile = DB.profiles.find(p => p.userId === req.params.userId);
  if (!profile) return res.status(404).json({ error: 'Perfil não encontrado' });
  const careers = aiEngine.recommendCareers(profile);
  res.json(careers);
});

app.get('/api/recommend/trails/:userId', (req, res) => {
  const profile = DB.profiles.find(p => p.userId === req.params.userId);
  if (!profile) return res.status(404).json({ error: 'Perfil não encontrado' });
  const trails = aiEngine.recommendTrails(profile);
  res.json(trails.map(t => ({
    ...t,
    progress: t.getProgress(req.params.userId),
    totalSteps: t.steps.length,
    completedSteps: t.steps.filter(s => s.completed).length,
  })));
});

// ─── TRAILS ────────────────────────────────────────────────────────────────────

app.get('/api/trails', (req, res) => {
  res.json(DB.trails.map(t => ({
    id: t.id, area: t.area, subarea: t.subarea, level: t.level,
    totalSteps: t.steps.length,
    completedSteps: t.steps.filter(s => s.completed).length,
  })));
});

app.post('/api/trails/:trailId/complete-step/:stepId', (req, res) => {
  const { trailId, stepId } = req.params;
  const { userId } = req.body;

  const trail = DB.trails.find(t => t.id === trailId);
  if (!trail) return res.status(404).json({ error: 'Trilha não encontrada' });

  const step = trail.steps.find(s => s.id === stepId);
  if (!step) return res.status(404).json({ error: 'Etapa não encontrada' });

  step.completeStep();

  let progress = DB.progress.find(p => p.userId === userId && p.trailId === trailId);
  if (!progress) {
    progress = new UserProgress({ userId, trailId });
    DB.progress.push(progress);
  }
  progress.completedSteps.push(stepId);
  progress.addXP(step.xpReward);

  // Notification
  const notif = new Notification({ userId, type: 'reminder', message: `+${step.xpReward} XP! Você completou: "${step.content}" 🚀` });
  DB.notifications.push(notif);

  res.json({ progress, xpGained: step.xpReward, newLevel: progress.level });
});

// ─── QUIZ ──────────────────────────────────────────────────────────────────────

app.get('/api/quiz/generate', (req, res) => {
  const level = parseInt(req.query.level) || 1;
  const quiz = aiEngine.generateQuiz(level);
  // Strip correct answers from response
  const safe = {
    id: quiz.id,
    difficulty: quiz.difficulty,
    questions: quiz.questions.map(q => ({ id: q.id, text: q.text, options: q.options }))
  };
  // Store quiz temporarily
  DB._quizzes = DB._quizzes || {};
  DB._quizzes[quiz.id] = quiz;
  res.json(safe);
});

app.post('/api/quiz/:quizId/submit', (req, res) => {
  const { answers, userId } = req.body;
  const quiz = (DB._quizzes || {})[req.params.quizId];
  if (!quiz) return res.status(404).json({ error: 'Quiz não encontrado' });

  const result = quiz.evaluateAnswers(answers);
  const xpGained = result.correct * 30;

  if (userId) {
    let progress = DB.progress.find(p => p.userId === userId) || new UserProgress({ userId, trailId: 'quiz' });
    if (!DB.progress.find(p => p.userId === userId && p.trailId === 'quiz')) DB.progress.push(progress);
    progress.addXP(xpGained);

    const notif = new Notification({ userId, type: 'alert', message: `Quiz concluído! ${result.correct}/${result.total} corretas — +${xpGained} XP 🎯` });
    DB.notifications.push(notif);
  }

  res.json({ ...result, xpGained });
});

// ─── CAREERS ───────────────────────────────────────────────────────────────────

app.get('/api/careers', (req, res) => {
  res.json(DB.careers.map(c => ({
    id: c.id, name: c.name, description: c.description,
    requiredSkills: c.requiredSkills, marketTrend: c.marketTrend, averageSalary: c.averageSalary
  })));
});

// ─── DROPOUT RISK ──────────────────────────────────────────────────────────────

app.get('/api/analytics/dropout/:userId', (req, res) => {
  const progress = DB.progress.find(p => p.userId === req.params.userId);
  const risk = aiEngine.predictDropoutRisk(progress);
  res.json(risk);
});

// ─── NOTIFICATIONS ─────────────────────────────────────────────────────────────

app.get('/api/notifications/:userId', (req, res) => {
  const notifs = DB.notifications.filter(n => n.userId === req.params.userId);
  res.json(notifs.reverse());
});

app.patch('/api/notifications/:notifId/read', (req, res) => {
  const n = DB.notifications.find(n => n.id === req.params.notifId);
  if (n) n.markAsRead();
  res.json({ ok: true });
});

// ─── PROFILE UPDATE ────────────────────────────────────────────────────────────

app.patch('/api/profile/:userId', (req, res) => {
  const profile = DB.profiles.find(p => p.userId === req.params.userId);
  if (!profile) return res.status(404).json({ error: 'Perfil não encontrado' });
  const { interests, goals, learningStyle } = req.body;
  if (interests) profile.updateInterests(interests);
  if (goals) profile.updateGoals(goals);
  if (learningStyle) profile.learningStyle = learningStyle;
  res.json(profile);
});

const PORT = 3001;
app.listen(PORT, () => console.log(`🚀 EduFlow API rodando em http://localhost:${PORT}`));
