// models/domain.js — EduFlow Domain Classes
const { v4: uuidv4 } = require('uuid');

class User {
  constructor({ name, email, password, role = 'student' }) {
    this.id = uuidv4();
    this.name = name;
    this.email = email;
    this.password = password;
    this.role = role; // 'student' | 'teacher' | 'admin'
    this.createdAt = new Date();
  }
  updateProfile(data) { Object.assign(this, data); }
  changePassword(newPass) { this.password = newPass; }
}

class StudentProfile {
  constructor({ userId, interests = [], goals = [], learningStyle = 'visual' }) {
    this.userId = userId;
    this.interests = interests;
    this.goals = goals;
    this.learningStyle = learningStyle; // 'visual' | 'practical' | 'theoretical'
    this.engagementLevel = 50;
  }
  updateInterests(interests) { this.interests = interests; }
  updateGoals(goals) { this.goals = goals; }
  calculateEngagement() {
    return Math.min(100, this.engagementLevel + 10);
  }
}

class Career {
  constructor({ name, description, requiredSkills, marketTrend, averageSalary }) {
    this.id = uuidv4();
    this.name = name;
    this.description = description;
    this.requiredSkills = requiredSkills;
    this.marketTrend = marketTrend; // 0-100
    this.averageSalary = averageSalary;
  }
  calculateCompatibility(profile) {
    const match = profile.interests.filter(i =>
      this.requiredSkills.some(s => s.toLowerCase().includes(i.toLowerCase()))
    ).length;
    return Math.round((match / Math.max(this.requiredSkills.length, 1)) * 100);
  }
}

class TrailStep {
  constructor({ type, content, xpReward }) {
    this.id = uuidv4();
    this.type = type; // 'video' | 'quiz' | 'task' | 'reflection'
    this.content = content;
    this.xpReward = xpReward;
    this.completed = false;
  }
  completeStep() { this.completed = true; }
}

class LearningTrail {
  constructor({ area, subarea, level, steps = [] }) {
    this.id = uuidv4();
    this.area = area;
    this.subarea = subarea;
    this.level = level; // 'beginner' | 'intermediate' | 'advanced'
    this.steps = steps;
  }
  getProgress(userId) {
    const done = this.steps.filter(s => s.completed).length;
    return Math.round((done / Math.max(this.steps.length, 1)) * 100);
  }
  unlockNextStep() {
    const next = this.steps.find(s => !s.completed);
    return next || null;
  }
}

class Question {
  constructor({ text, options, correctAnswer }) {
    this.id = uuidv4();
    this.text = text;
    this.options = options;
    this.correctAnswer = correctAnswer;
  }
}

class Quiz {
  constructor({ questions = [], difficulty = 1 }) {
    this.id = uuidv4();
    this.questions = questions;
    this.difficulty = difficulty;
  }
  evaluateAnswers(answers) {
    let correct = 0;
    this.questions.forEach((q, i) => {
      if (answers[i] === q.correctAnswer) correct++;
    });
    return { correct, total: this.questions.length, score: Math.round((correct / this.questions.length) * 100) };
  }
}

class UserProgress {
  constructor({ userId, trailId }) {
    this.userId = userId;
    this.trailId = trailId;
    this.completedSteps = [];
    this.xp = 0;
    this.level = 1;
  }
  addXP(amount) {
    this.xp += amount;
    this.levelUp();
  }
  levelUp() {
    const newLevel = Math.floor(this.xp / 200) + 1;
    this.level = newLevel;
  }
}

class Streak {
  constructor(userId) {
    this.userId = userId;
    this.currentDays = 0;
    this.lastAccess = null;
  }
  updateStreak() {
    const today = new Date();
    if (!this.lastAccess) {
      this.currentDays = 1;
    } else {
      const diff = Math.floor((today - new Date(this.lastAccess)) / 86400000);
      if (diff === 1) this.currentDays++;
      else if (diff > 1) this.currentDays = 1;
    }
    this.lastAccess = today;
  }
  resetIfInactive() {
    if (this.lastAccess) {
      const diff = Math.floor((new Date() - new Date(this.lastAccess)) / 86400000);
      if (diff > 1) this.currentDays = 0;
    }
  }
}

class Notification {
  constructor({ userId, type, message }) {
    this.id = uuidv4();
    this.userId = userId;
    this.type = type; // 'reminder' | 'suggestion' | 'alert'
    this.message = message;
    this.read = false;
    this.createdAt = new Date();
  }
  markAsRead() { this.read = true; }
}

class AIEngine {
  recommendCareers(profile) {
    const careers = DB.careers;
    return careers
      .map(c => ({ ...c, compatibility: c.calculateCompatibility(profile) }))
      .sort((a, b) => b.compatibility - a.compatibility)
      .slice(0, 3);
  }
  recommendTrails(profile) {
    return DB.trails
      .filter(t => profile.interests.some(i => t.area.toLowerCase().includes(i.toLowerCase())))
      .slice(0, 3);
  }
  generateQuiz(level = 1) {
    const pool = DB.questionPool.filter(q => q.difficulty <= level);
    const selected = pool.sort(() => Math.random() - 0.5).slice(0, 5);
    return new Quiz({ questions: selected, difficulty: level });
  }
  predictDropoutRisk(progress) {
    if (!progress) return { risk: 'low', score: 10 };
    const xpRate = progress.xp / 100;
    const risk = xpRate < 0.3 ? 'high' : xpRate < 0.7 ? 'medium' : 'low';
    return { risk, score: Math.round((1 - xpRate) * 100) };
  }
}

// In-memory database
const DB = {
  users: [],
  profiles: [],
  progress: [],
  streaks: [],
  notifications: [],
  careers: [
    new Career({ name: 'Desenvolvedor Full Stack', description: 'Cria aplicações web completas', requiredSkills: ['javascript', 'react', 'node', 'banco de dados'], marketTrend: 92, averageSalary: 9500 }),
    new Career({ name: 'Cientista de Dados', description: 'Analisa e interpreta dados complexos', requiredSkills: ['python', 'machine learning', 'estatística', 'sql'], marketTrend: 88, averageSalary: 11000 }),
    new Career({ name: 'Designer UX/UI', description: 'Projeta experiências digitais', requiredSkills: ['design', 'figma', 'pesquisa', 'prototipação'], marketTrend: 78, averageSalary: 7800 }),
    new Career({ name: 'DevOps Engineer', description: 'Automatiza e gerencia infraestrutura', requiredSkills: ['linux', 'docker', 'kubernetes', 'ci/cd'], marketTrend: 85, averageSalary: 12000 }),
    new Career({ name: 'Engenheiro de IA', description: 'Desenvolve sistemas de inteligência artificial', requiredSkills: ['python', 'machine learning', 'deep learning', 'matemática'], marketTrend: 95, averageSalary: 15000 }),
  ],
  trails: [
    Object.assign(new LearningTrail({ area: 'javascript', subarea: 'Fundamentos', level: 'beginner' }), {
      steps: [
        new TrailStep({ type: 'video', content: 'Introdução ao JavaScript', xpReward: 50 }),
        new TrailStep({ type: 'quiz', content: 'Quiz: Variáveis e Tipos', xpReward: 80 }),
        new TrailStep({ type: 'task', content: 'Crie sua primeira função', xpReward: 120 }),
      ]
    }),
    Object.assign(new LearningTrail({ area: 'python', subarea: 'Data Science', level: 'intermediate' }), {
      steps: [
        new TrailStep({ type: 'video', content: 'Python para Dados com Pandas', xpReward: 60 }),
        new TrailStep({ type: 'task', content: 'Analise um dataset real', xpReward: 150 }),
      ]
    }),
    Object.assign(new LearningTrail({ area: 'design', subarea: 'UI Principles', level: 'beginner' }), {
      steps: [
        new TrailStep({ type: 'video', content: 'Princípios de Design Visual', xpReward: 50 }),
        new TrailStep({ type: 'reflection', content: 'Critique 3 interfaces', xpReward: 100 }),
      ]
    }),
    Object.assign(new LearningTrail({ area: 'machine learning', subarea: 'Redes Neurais', level: 'advanced' }), {
      steps: [
        new TrailStep({ type: 'video', content: 'Fundamentos de Redes Neurais', xpReward: 80 }),
        new TrailStep({ type: 'quiz', content: 'Quiz: Backpropagation', xpReward: 120 }),
        new TrailStep({ type: 'task', content: 'Implemente um MLP do zero', xpReward: 250 }),
      ]
    }),
  ],
  questionPool: [
    { id: uuidv4(), text: 'O que é uma variável?', options: ['Um tipo fixo', 'Um espaço de armazenamento nomeado', 'Uma função', 'Um loop'], correctAnswer: 'Um espaço de armazenamento nomeado', difficulty: 1 },
    { id: uuidv4(), text: 'Qual estrutura permite repetição?', options: ['if', 'function', 'for', 'class'], correctAnswer: 'for', difficulty: 1 },
    { id: uuidv4(), text: 'O que é uma API REST?', options: ['Interface de banco', 'Protocolo de comunicação web', 'Linguagem de programação', 'Framework'], correctAnswer: 'Protocolo de comunicação web', difficulty: 2 },
    { id: uuidv4(), text: 'O que faz o método map() em JS?', options: ['Filtra elementos', 'Transforma cada elemento', 'Encontra um elemento', 'Soma elementos'], correctAnswer: 'Transforma cada elemento', difficulty: 2 },
    { id: uuidv4(), text: 'O que é machine learning?', options: ['Programação manual de regras', 'Sistemas que aprendem com dados', 'Banco de dados', 'Interface gráfica'], correctAnswer: 'Sistemas que aprendem com dados', difficulty: 3 },
  ]
};

const aiEngine = new AIEngine();

module.exports = {
  User,
  StudentProfile,
  Career,
  TrailStep,
  LearningTrail,
  Question,
  Quiz,
  UserProgress,
  Streak,
  Notification,
  AIEngine,
  DB,
  aiEngine
};