import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, Code2, GitBranch, GitCommit, GitPullRequest, CheckCircle2, Rocket, Bot, FileCode, FolderOpen, ChevronRight } from 'lucide-react';

// Terminal animation data
const terminalCommands = [
  { cmd: '$ git init meu-projeto-ai', delay: 80 },
  { cmd: 'Initialized empty Git repository in /home/ai/meu-projeto-ai/.git/', delay: 20, isOutput: true },
  { cmd: '$ git remote add origin https://github.com/ai-dev/meu-projeto-ai.git', delay: 60 },
  { cmd: '$ git add .', delay: 40 },
  { cmd: '$ git commit -m "feat: projeto criado por IA 🤖"', delay: 50 },
  { cmd: '[main (root-commit) a1b2c3d] feat: projeto criado por IA 🤖', delay: 20, isOutput: true },
  { cmd: ' 12 files changed, 847 insertions(+)', delay: 20, isOutput: true },
  { cmd: '$ git push -u origin main', delay: 60 },
  { cmd: 'Enumerating objects: 15, done.', delay: 20, isOutput: true },
  { cmd: 'Counting objects: 100% (15/15), done.', delay: 20, isOutput: true },
  { cmd: 'Writing objects: 100% (15/15), 24.3 KiB, done.', delay: 20, isOutput: true },
  { cmd: 'To github.com:ai-dev/meu-projeto-ai.git', delay: 20, isOutput: true },
  { cmd: ' * [new branch]      main -> main', delay: 20, isOutput: true },
  { cmd: 'Branch \'main\' set up to track remote branch \'main\' from \'origin\'.', delay: 20, isOutput: true },
  { cmd: '✅ Deploy completo com sucesso!', delay: 30, isOutput: true, success: true },
];

// Code to display in editor
const codeLines = [
  { num: 1, content: 'import React from "react";', color: 'text-purple-400' },
  { num: 2, content: 'import { createRoot } from "react-dom/client";', color: 'text-purple-400' },
  { num: 3, content: '', color: '' },
  { num: 4, content: '// 🤖 Código gerado por IA', color: 'text-gray-500' },
  { num: 5, content: 'const App = () => {', color: 'text-blue-400' },
  { num: 6, content: '  const [count, setCount] = useState(0);', color: 'text-yellow-300' },
  { num: 7, content: '', color: '' },
  { num: 8, content: '  return (', color: 'text-blue-400' },
  { num: 9, content: '    <div className="app">', color: 'text-green-400' },
  { num: 10, content: '      <h1>🚀 Criado por IA</h1>', color: 'text-green-400' },
  { num: 11, content: '      <p>Push feito para o GitHub!</p>', color: 'text-green-400' },
  { num: 12, content: '      <button onClick={() => setCount(c => c + 1)}>', color: 'text-green-400' },
  { num: 13, content: '        Cliques: {count}', color: 'text-orange-300' },
  { num: 14, content: '      </button>', color: 'text-green-400' },
  { num: 15, content: '    </div>', color: 'text-green-400' },
  { num: 16, content: '  );', color: 'text-blue-400' },
  { num: 17, content: '};', color: 'text-blue-400' },
  { num: 18, content: '', color: '' },
  { num: 19, content: 'createRoot(document.getElementById("root")).render(<App />);', color: 'text-purple-400' },
];

// File tree
const fileTree = [
  { name: 'meu-projeto-ai/', type: 'folder', indent: 0 },
  { name: 'src/', type: 'folder', indent: 1 },
  { name: 'App.tsx', type: 'file', indent: 2 },
  { name: 'main.tsx', type: 'file', indent: 2 },
  { name: 'index.css', type: 'file', indent: 2 },
  { name: 'public/', type: 'folder', indent: 1 },
  { name: 'index.html', type: 'file', indent: 1 },
  { name: 'package.json', type: 'file', indent: 1 },
  { name: 'tsconfig.json', type: 'file', indent: 1 },
  { name: 'vite.config.ts', type: 'file', indent: 1 },
  { name: '.gitignore', type: 'file', indent: 1 },
  { name: 'README.md', type: 'file', indent: 1 },
];

// Contribution graph data
const generateContributions = () => {
  const weeks = 20;
  const data = [];
  for (let w = 0; w < weeks; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      week.push(Math.floor(Math.random() * 5));
    }
    data.push(week);
  }
  return data;
};

function TypingText({ text, speed = 50, onComplete }: { text: string; speed?: number; onComplete?: () => void }) {
  const [displayed, setDisplayed] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (currentIndex < text.length) {
      const timer = setTimeout(() => {
        setDisplayed(prev => prev + text[currentIndex]);
        setCurrentIndex(prev => prev + 1);
      }, speed);
      return () => clearTimeout(timer);
    } else if (onComplete) {
      onComplete();
    }
  }, [currentIndex, text, speed, onComplete]);

  return <span>{displayed}<span className="animate-pulse">|</span></span>;
}

function TerminalSection() {
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [currentLine, setCurrentLine] = useState(0);
  const [currentChar, setCurrentChar] = useState(0);
  const [displayedLines, setDisplayedLines] = useState<string[]>([]);
  const terminalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentLine >= terminalCommands.length) return;

    const cmd = terminalCommands[currentLine];

    if (cmd.isOutput) {
      const timer = setTimeout(() => {
        setDisplayedLines(prev => [...prev, cmd.cmd]);
        setCurrentLine(prev => prev + 1);
        setCurrentChar(0);
      }, 300);
      return () => clearTimeout(timer);
    }

    if (currentChar < cmd.cmd.length) {
      const timer = setTimeout(() => {
        setDisplayedLines(prev => {
          const newLines = [...prev];
          if (newLines.length <= currentLine) {
            newLines.push(cmd.cmd.substring(0, currentChar + 1));
          } else {
            newLines[currentLine] = cmd.cmd.substring(0, currentChar + 1);
          }
          return newLines;
        });
        setCurrentChar(prev => prev + 1);
      }, cmd.delay);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => {
        setCurrentLine(prev => prev + 1);
        setCurrentChar(0);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [currentLine, currentChar]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [displayedLines]);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="bg-[#1e1e2e] rounded-xl overflow-hidden shadow-2xl border border-gray-700/50">
        {/* Terminal header */}
        <div className="flex items-center gap-2 px-4 py-3 bg-[#181825] border-b border-gray-700/50">
          <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
          <div className="flex-1 text-center">
            <span className="text-gray-400 text-sm font-mono">Terminal — AI Dev</span>
          </div>
          <Terminal size={16} className="text-gray-400" />
        </div>
        {/* Terminal body */}
        <div ref={terminalRef} className="p-4 font-mono text-sm max-h-80 overflow-y-auto min-h-[200px]">
          {displayedLines.map((line, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`py-0.5 ${
                line.startsWith('$') ? 'text-green-400' :
                line.includes('✅') ? 'text-green-300 font-bold' :
                'text-gray-400'
              }`}
            >
              {line}
            </motion.div>
          ))}
          {currentLine < terminalCommands.length && !terminalCommands[currentLine]?.isOutput && (
            <span className="text-green-400 animate-pulse">▊</span>
          )}
        </div>
      </div>
    </div>
  );
}

function CodeEditor() {
  const [visibleLines, setVisibleLines] = useState(0);
  const [activeFile, setActiveFile] = useState('App.tsx');

  useEffect(() => {
    const timer = setInterval(() => {
      setVisibleLines(prev => {
        if (prev >= codeLines.length) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 150);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="bg-[#1e1e2e] rounded-xl overflow-hidden shadow-2xl border border-gray-700/50">
        {/* Editor header */}
        <div className="flex items-center px-4 py-2 bg-[#181825] border-b border-gray-700/50">
          <div className="flex gap-1">
            <button className="px-3 py-1 text-xs bg-[#1e1e2e] text-blue-400 rounded-t font-mono border-b-2 border-blue-400">
              {activeFile}
            </button>
            <button className="px-3 py-1 text-xs text-gray-500 font-mono hover:text-gray-300">
              index.css
            </button>
            <button className="px-3 py-1 text-xs text-gray-500 font-mono hover:text-gray-300">
              main.tsx
            </button>
          </div>
          <div className="flex-1"></div>
          <Code2 size={16} className="text-gray-400" />
        </div>
        {/* Code content */}
        <div className="p-4 font-mono text-sm overflow-x-auto">
          {codeLines.slice(0, visibleLines).map((line, i) => (
            <motion.div
              key={line.num}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="flex"
            >
              <span className="text-gray-600 w-8 text-right mr-4 select-none">{line.num}</span>
              <span className={line.color}>{line.content || '\u00A0'}</span>
            </motion.div>
          ))}
          {visibleLines < codeLines.length && (
            <div className="flex">
              <span className="text-gray-600 w-8 text-right mr-4">{visibleLines + 1}</span>
              <span className="text-gray-400 animate-pulse">▊</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FileExplorer() {
  const [visibleFiles, setVisibleFiles] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setVisibleFiles(prev => {
        if (prev >= fileTree.length) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 200);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-[#1e1e2e] rounded-xl overflow-hidden shadow-2xl border border-gray-700/50 w-full max-w-xs">
      <div className="flex items-center gap-2 px-4 py-3 bg-[#181825] border-b border-gray-700/50">
        <FolderOpen size={16} className="text-yellow-400" />
        <span className="text-gray-300 text-sm font-mono">Explorer</span>
      </div>
      <div className="p-3 font-mono text-sm">
        {fileTree.slice(0, visibleFiles).map((file, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex items-center gap-1 py-0.5 px-2 hover:bg-[#2a2a3e] rounded cursor-pointer ${
              file.type === 'folder' ? 'text-yellow-400' : 'text-gray-300'
            }`}
            style={{ paddingLeft: `${file.indent * 16 + 8}px` }}
          >
            {file.type === 'folder' ? (
              <ChevronRight size={12} className="text-gray-500" />
            ) : (
              <FileCode size={12} className="text-blue-400" />
            )}
            <span className="text-xs">{file.name}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function ContributionGraph() {
  const contributions = generateContributions();
  const colors = ['bg-gray-800', 'bg-green-900', 'bg-green-700', 'bg-green-500', 'bg-green-400'];

  return (
    <div className="bg-[#1e1e2e] rounded-xl p-4 border border-gray-700/50">
      <div className="flex items-center gap-2 mb-3">
        <GitCommit size={16} className="text-green-400" />
        <span className="text-gray-300 text-sm font-mono">Contribuições da IA</span>
      </div>
      <div className="flex gap-1">
        {contributions.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) => (
              <motion.div
                key={`${wi}-${di}`}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: (wi * 7 + di) * 0.02 }}
                className={`w-3 h-3 rounded-sm ${colors[day]}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3 text-xs text-gray-500">
        <span>Menos</span>
        {colors.map((color, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${color}`} />
        ))}
        <span>Mais</span>
      </div>
    </div>
  );
}

function GitHubPushAnimation() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStage(prev => {
        if (prev >= 4) return prev;
        return prev + 1;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  const stages = [
    { icon: <FileCode size={24} />, label: 'Criando arquivos...', color: 'text-blue-400' },
    { icon: <GitBranch size={24} />, label: 'Git add & commit...', color: 'text-yellow-400' },
    { icon: <GitPullRequest size={24} />, label: 'Push para GitHub...', color: 'text-purple-400' },
    { icon: <Rocket size={24} />, label: 'Deploy automático!', color: 'text-green-400' },
    { icon: <CheckCircle2 size={24} />, label: '✅ Tudo pronto!', color: 'text-green-400' },
  ];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-4">
        {stages.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{
              opacity: i <= stage ? 1 : 0.2,
              scale: i <= stage ? 1 : 0.8,
            }}
            transition={{ duration: 0.5, delay: i * 0.2 }}
            className="flex flex-col items-center gap-2"
          >
            <div className={`p-3 rounded-full border-2 ${
              i < stage ? 'border-green-500 bg-green-500/10' :
              i === stage ? 'border-blue-500 bg-blue-500/10' :
              'border-gray-700 bg-gray-800/50'
            }`}>
              <span className={i <= stage ? s.color : 'text-gray-600'}>{s.icon}</span>
            </div>
            <span className={`text-xs font-mono ${i <= stage ? 'text-gray-300' : 'text-gray-600'}`}>
              {s.label}
            </span>
          </motion.div>
        ))}
      </div>
      {/* Progress line */}
      <div className="w-full max-w-md h-1 bg-gray-800 rounded-full overflow-hidden mt-4">
        <motion.div
          className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-green-500 rounded-full"
          initial={{ width: '0%' }}
          animate={{ width: `${(stage / 4) * 100}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>
    </div>
  );
}

function StepIndicator({ step, title, isActive }: { step: number; title: string; isActive: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className={`flex items-center gap-3 ${isActive ? 'text-white' : 'text-gray-500'}`}
    >
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
        isActive ? 'bg-blue-500 text-white' : 'bg-gray-700 text-gray-400'
      }`}>
        {step}
      </div>
      <span className="font-mono text-sm">{title}</span>
    </motion.div>
  );
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [currentSection, setCurrentSection] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setStarted(true), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#0f0f1a] text-white overflow-x-hidden">
      {/* Background gradient effects */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-green-500/3 rounded-full blur-3xl"></div>
      </div>

      {/* Hero Section */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-4">
        <AnimatePresence>
          {started && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center max-w-4xl"
            >
              {/* AI Avatar */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', duration: 0.8 }}
                className="w-24 h-24 mx-auto mb-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20"
              >
                <Bot size={48} className="text-white" />
              </motion.div>

              <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-400 to-green-400 bg-clip-text text-transparent">
                Eu criando e subindo
                <br />
                código para o GitHub
              </h1>

              <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
                Uma demonstração em tempo real de como eu, uma IA, crio projetos completos
                e faço push para o GitHub — do zero ao deploy.
              </p>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1 }}
                className="flex items-center justify-center gap-4"
              >
                <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full">
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                  <span className="text-green-400 text-sm font-mono">Online</span>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-500/10 border border-blue-500/30 rounded-full">
                  <GitBranch size={14} className="text-blue-400" />
                  <span className="text-blue-400 text-sm font-mono">main branch</span>
                </div>
              </motion.div>

              {/* Scroll indicator */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, y: [0, 10, 0] }}
                transition={{ delay: 2, y: { repeat: Infinity, duration: 2 } }}
                className="mt-16 text-gray-500"
              >
                <span className="text-sm font-mono">↓ Role para ver a mágica acontecer ↓</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Step 1: File Explorer */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-8"
          >
            <StepIndicator step={1} title="Criando a estrutura do projeto" isActive={true} />
            <h2 className="text-3xl font-bold mt-4 text-gray-100">
              📁 Gerando os arquivos
            </h2>
            <p className="text-gray-400 mt-2">
              Eu crio toda a estrutura do projeto, organizando pastas e arquivos.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <FileExplorer />
          </motion.div>
        </div>
      </section>

      {/* Step 2: Code Editor */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-8"
          >
            <StepIndicator step={2} title="Escrevendo o código" isActive={true} />
            <h2 className="text-3xl font-bold mt-4 text-gray-100">
              💻 Escrevendo o código
            </h2>
            <p className="text-gray-400 mt-2">
              Eu escrevo cada linha de código com sintaxe perfeita e boas práticas.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <CodeEditor />
          </motion.div>
        </div>
      </section>

      {/* Step 3: Terminal / Git */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-8"
          >
            <StepIndicator step={3} title="Git commit & push" isActive={true} />
            <h2 className="text-3xl font-bold mt-4 text-gray-100">
              🚀 Fazendo push para o GitHub
            </h2>
            <p className="text-gray-400 mt-2">
              Inicializo o repositório, faço commit e push — tudo via terminal.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <TerminalSection />
          </motion.div>
        </div>
      </section>

      {/* Step 4: Push Animation */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-8 text-center"
          >
            <StepIndicator step={4} title="Deploy e publicação" isActive={true} />
            <h2 className="text-3xl font-bold mt-4 text-gray-100">
              ⚡ Pipeline de Deploy
            </h2>
            <p className="text-gray-400 mt-2">
              O GitHub Actions cuida do deploy automático.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <GitHubPushAnimation />
          </motion.div>
        </div>
      </section>

      {/* Step 5: Results */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mb-8 text-center"
          >
            <StepIndicator step={5} title="Resultado final" isActive={true} />
            <h2 className="text-3xl font-bold mt-4 text-gray-100">
              🎉 Projeto no ar!
            </h2>
            <p className="text-gray-400 mt-2">
              O projeto está no GitHub e rodando em produção.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
            className="grid md:grid-cols-2 gap-6"
          >
            {/* GitHub Card */}
            <div className="bg-[#1e1e2e] rounded-xl p-6 border border-gray-700/50">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                  <GitBranch size={20} className="text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold">ai-dev/meu-projeto-ai</h3>
                  <p className="text-gray-500 text-xs">Repositório público</p>
                </div>
              </div>
              <p className="text-gray-400 text-sm mb-4">
                🤖 Projeto completo criado por IA com React, TypeScript e Vite.
                Deploy automático via GitHub Actions.
              </p>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded-full bg-blue-400"></div> TypeScript
                </span>
                <span className="flex items-center gap-1">
                  <GitCommit size={12} /> 1 commit
                </span>
                <span className="flex items-center gap-1">
                  ⭐ 42
                </span>
              </div>
            </div>

            {/* Contribution Graph */}
            <ContributionGraph />
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8"
          >
            {[
              { label: 'Arquivos criados', value: '12', icon: <FileCode size={20} /> },
              { label: 'Linhas de código', value: '847', icon: <Code2 size={20} /> },
              { label: 'Tempo total', value: '~30s', icon: <Rocket size={20} /> },
              { label: 'Commits', value: '1', icon: <GitCommit size={20} /> },
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.6 + i * 0.1 }}
                className="bg-[#1e1e2e] rounded-xl p-4 border border-gray-700/50 text-center"
              >
                <div className="text-blue-400 mb-2 flex justify-center">{stat.icon}</div>
                <div className="text-2xl font-bold text-white">{stat.value}</div>
                <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How to push to GitHub */}
      <section className="relative py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-bold text-gray-100 mb-4">
              📤 Como subir para o GitHub
            </h2>
            <p className="text-gray-400 text-lg">
              Siga estes passos para fazer push deste projeto para o seu repositório
            </p>
          </motion.div>

          {/* Step by step guide */}
          <div className="space-y-6">
            {/* Step 1 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="bg-[#1e1e2e] rounded-xl p-6 border border-gray-700/50"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <span className="text-blue-400 font-bold">1</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-white font-bold mb-2">Crie um repositório no GitHub</h3>
                  <p className="text-gray-400 text-sm mb-3">
                    Vá em github.com/new e crie um novo repositório (não inicialize com README)
                  </p>
                  <div className="bg-[#0f0f1a] rounded-lg p-3 font-mono text-sm">
                    <span className="text-gray-500"># No GitHub, crie um repo chamado:</span>
                    <br />
                    <span className="text-green-400">meu-projeto-ai</span>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Step 2 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-[#1e1e2e] rounded-xl p-6 border border-gray-700/50"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                  <span className="text-purple-400 font-bold">2</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-white font-bold mb-2">Inicialize o Git localmente</h3>
                  <p className="text-gray-400 text-sm mb-3">
                    Na pasta do projeto, execute estes comandos:
                  </p>
                  <div className="bg-[#0f0f1a] rounded-lg p-4 font-mono text-sm space-y-1">
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git init</span></div>
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git add .</span></div>
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git commit -m <span className="text-yellow-300">"feat: projeto criado por IA 🤖"</span></span></div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Step 3 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-[#1e1e2e] rounded-xl p-6 border border-gray-700/50"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-pink-500/20 flex items-center justify-center">
                  <span className="text-pink-400 font-bold">3</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-white font-bold mb-2">Conecte ao GitHub e faça push</h3>
                  <p className="text-gray-400 text-sm mb-3">
                    Substitua SEU-USUARIO pelo seu username do GitHub:
                  </p>
                  <div className="bg-[#0f0f1a] rounded-lg p-4 font-mono text-sm space-y-1">
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git branch -M main</span></div>
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git remote add origin https://github.com/<span className="text-blue-400">SEU-USUARIO</span>/meu-projeto-ai.git</span></div>
                    <div><span className="text-green-400">$</span> <span className="text-gray-300">git push -u origin main</span></div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Step 4 */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="bg-[#1e1e2e] rounded-xl p-6 border border-gray-700/50"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                  <span className="text-green-400 font-bold">4</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-white font-bold mb-2">✅ Pronto! Seu projeto está no GitHub</h3>
                  <p className="text-gray-400 text-sm mb-3">
                    Acesse seu repositório em:
                  </p>
                  <div className="bg-[#0f0f1a] rounded-lg p-4 font-mono text-sm">
                    <span className="text-blue-400">https://github.com/SEU-USUARIO/meu-projeto-ai</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Quick copy command */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4 }}
            className="mt-8 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-xl p-6 border border-blue-500/30"
          >
            <h3 className="text-white font-bold mb-3 flex items-center gap-2">
              <Rocket size={20} className="text-blue-400" />
              Comando rápido (copie e cole):
            </h3>
            <div className="bg-[#0f0f1a] rounded-lg p-4 font-mono text-xs md:text-sm overflow-x-auto">
              <code className="text-gray-300">
                <span className="text-green-400">git init && git add . && git commit -m "feat: projeto criado por IA 🤖" && git branch -M main && git remote add origin https://github.com/SEU-USUARIO/meu-projeto-ai.git && git push -u origin main</span>
              </code>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative py-12 px-4 border-t border-gray-800">
        <div className="max-w-6xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Bot size={20} className="text-blue-400" />
            <span className="text-gray-400 font-mono text-sm">Feito por IA • Subido para GitHub</span>
          </div>
          <p className="text-gray-600 text-xs">
            Este site foi 100% criado por uma IA e é um exemplo do processo de desenvolvimento e deploy.
          </p>
        </div>
      </footer>
    </div>
  );
}
