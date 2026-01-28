import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { 
  Link2, Search, FolderOpen, Tag, Plus, ExternalLink, 
  X, Globe, FileText, Bookmark, Sparkles, 
  Shield, ArrowRight,
  LayoutGrid, List, LogOut, User, Bell,
  Trash2, Star,
  Clock, TrendingUp, RefreshCw,
  Brain, Target, Lightbulb
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import './App.css'

gsap.registerPlugin(ScrollTrigger)

// Types
interface Category {
  id: string
  name: string
  icon: string
  count: number
  color: string
}

interface Resource {
  id: string
  title: string
  url: string
  domain: string
  categoryId: string
  tags: string[]
  note?: string
  createdAt: Date
  isFavorite: boolean
  type: 'article' | 'video' | 'image' | 'document' | 'other'
}

interface UserData {
  id: string
  email: string
  name: string
  avatar?: string
  isFirstTime: boolean
  onboardingStep: number
}

interface OnboardingStep {
  id: number
  title: string
  description: string
  target: string
  position: 'top' | 'bottom' | 'left' | 'right'
}

interface SearchMatch {
  resource: Resource
  confidence: number
  matchReasons: string[]
  matchedFields: string[]
}

interface SearchIntent {
  type: 'exact' | 'semantic' | 'related' | 'broad'
  keywords: string[]
  context: string
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 1,
    title: 'Welcome to Your Dashboard! 👋',
    description: 'This is your personal space to organize all your online resources. Let\'s take a quick tour!',
    target: 'dashboard-header',
    position: 'bottom'
  },
  {
    id: 2,
    title: 'Add Resources Easily',
    description: 'Click this button to add any link. We\'ll automatically fetch the title and preview!',
    target: 'add-resource-btn',
    position: 'left'
  },
  {
    id: 3,
    title: 'Organize with Categories',
    description: 'Create categories to group your resources. Switch between them to stay focused!',
    target: 'categories-section',
    position: 'right'
  },
  {
    id: 4,
    title: 'Search Everything',
    description: 'Find any resource instantly by title, domain, tags, or notes!',
    target: 'search-bar',
    position: 'bottom'
  },
  {
    id: 5,
    title: 'Filter & Sort',
    description: 'Use filters to narrow down results and sort by date, name, or favorites!',
    target: 'filter-section',
    position: 'bottom'
  },
  {
    id: 6,
    title: 'Intelligent Search Agent 🤖',
    description: 'Toggle Smart Search to find resources based on intent, not just keywords!',
    target: 'smart-search-toggle',
    position: 'bottom'
  }
]

// Intelligent Search Agent
const SEMANTIC_KEYWORDS: Record<string, string[]> = {
  'react': ['react', 'jsx', 'component', 'hook', 'usestate', 'useeffect', 'frontend', 'spa'],
  'javascript': ['javascript', 'js', 'es6', 'typescript', 'node', 'npm', 'async', 'promise'],
  'design': ['design', 'ui', 'ux', 'interface', 'visual', 'aesthetic', 'layout', 'color'],
  'backend': ['backend', 'server', 'api', 'database', 'sql', 'node', 'express', 'rest'],
  'learning': ['tutorial', 'guide', 'course', 'learn', 'beginner', 'introduction', 'getting started'],
  'reference': ['docs', 'documentation', 'reference', 'cheatsheet', 'handbook', 'manual'],
  'tools': ['tool', 'library', 'framework', 'plugin', 'extension', 'app', 'software'],
  'career': ['career', 'job', 'interview', 'salary', 'hiring', 'resume', 'portfolio'],
}

function analyzeSearchIntent(query: string): SearchIntent {
  const normalizedQuery = query.toLowerCase().trim()
  const words = normalizedQuery.split(/\s+/)
  
  // Detect intent type
  let type: SearchIntent['type'] = 'broad'
  if (words.length === 1) type = 'broad'
  else if (words.length <= 3) type = 'related'
  else type = 'semantic'
  
  // Check for exact phrases
  const hasQuotes = query.includes('"')
  if (hasQuotes) type = 'exact'
  
  // Extract keywords
  const keywords = words.filter(w => w.length > 2)
  
  return {
    type,
    keywords,
    context: normalizedQuery
  }
}

function calculateConfidence(resource: Resource, intent: SearchIntent, query: string): SearchMatch | null {
  const normalizedQuery = query.toLowerCase()
  const queryWords = normalizedQuery.split(/\s+/)
  
  let score = 0
  const reasons: string[] = []
  const matchedFields: string[] = []
  
  // Title matching (highest weight)
  const titleLower = resource.title.toLowerCase()
  if (titleLower.includes(normalizedQuery)) {
    score += 100
    reasons.push('Exact title match')
    matchedFields.push('title')
  } else {
    // Partial title matches
    let titleMatches = 0
    queryWords.forEach(word => {
      if (titleLower.includes(word)) {
        titleMatches++
        score += 25
      }
    })
    if (titleMatches > 0) {
      reasons.push(`${titleMatches} word(s) in title`)
      matchedFields.push('title')
    }
  }
  
  // Tag matching
  let tagMatches = 0
  resource.tags.forEach(tag => {
    const tagLower = tag.toLowerCase()
    queryWords.forEach(word => {
      if (tagLower.includes(word) || word.includes(tagLower)) {
        tagMatches++
        score += 30
      }
    })
  })
  if (tagMatches > 0) {
    reasons.push(`${tagMatches} matching tag(s)`)
    matchedFields.push('tags')
  }
  
  // Semantic keyword expansion
  intent.keywords.forEach(keyword => {
    const relatedWords = SEMANTIC_KEYWORDS[keyword] || []
    relatedWords.forEach(related => {
      if (titleLower.includes(related)) {
        score += 15
        if (!reasons.includes('Semantic match')) {
          reasons.push('Semantic match')
          matchedFields.push('semantic')
        }
      }
      resource.tags.forEach(tag => {
        if (tag.toLowerCase().includes(related)) {
          score += 10
        }
      })
    })
  })
  
  // Note matching
  if (resource.note) {
    const noteLower = resource.note.toLowerCase()
    let noteMatches = 0
    queryWords.forEach(word => {
      if (noteLower.includes(word)) {
        noteMatches++
        score += 15
      }
    })
    if (noteMatches > 0) {
      reasons.push(`${noteMatches} word(s) in notes`)
      matchedFields.push('notes')
    }
  }
  
  // Domain matching
  const domainLower = resource.domain.toLowerCase()
  queryWords.forEach(word => {
    if (domainLower.includes(word)) {
      score += 10
      if (!matchedFields.includes('domain')) {
        reasons.push('Domain match')
        matchedFields.push('domain')
      }
    }
  })
  
  // Favorites boost
  if (resource.isFavorite) {
    score += 5
    reasons.push('Favorite resource')
  }
  
  // Recency boost
  const daysSinceAdded = (Date.now() - resource.createdAt.getTime()) / (1000 * 60 * 60 * 24)
  if (daysSinceAdded < 7) {
    score += 5
    reasons.push('Added recently')
  }
  
  // Normalize score to 0-100
  const normalizedScore = Math.min(100, Math.max(0, score))
  
  // Only return if confidence is above threshold
  if (normalizedScore < 10) return null
  
  return {
    resource,
    confidence: normalizedScore,
    matchReasons: reasons.slice(0, 3),
    matchedFields
  }
}

function intelligentSearch(resources: Resource[], query: string): SearchMatch[] {
  if (!query.trim()) return []
  
  const intent = analyzeSearchIntent(query)
  
  const matches = resources
    .map(r => calculateConfidence(r, intent, query))
    .filter((m): m is SearchMatch => m !== null)
    .sort((a, b) => b.confidence - a.confidence)
  
  return matches
}

const MOCK_CATEGORIES: Category[] = [
  { id: '1', name: 'All Resources', icon: 'LayoutGrid', count: 24, color: '#7B61FF' },
  { id: '2', name: 'Development', icon: 'Code', count: 8, color: '#10B981' },
  { id: '3', name: 'Design', icon: 'Palette', count: 6, color: '#F59E0B' },
  { id: '4', name: 'Reading', icon: 'BookOpen', count: 5, color: '#EF4444' },
  { id: '5', name: 'Videos', icon: 'Video', count: 3, color: '#8B5CF6' },
  { id: '6', name: 'Tools', icon: 'Wrench', count: 2, color: '#06B6D4' },
]

const MOCK_RESOURCES: Resource[] = [
  {
    id: '1',
    title: 'Modern React Patterns',
    url: 'https://react.dev/learn',
    domain: 'react.dev',
    categoryId: '2',
    tags: ['React', 'JavaScript', 'Frontend'],
    note: 'Great reference for hooks and patterns',
    createdAt: new Date('2024-01-20'),
    isFavorite: true,
    type: 'article'
  },
  {
    id: '2',
    title: 'UI Design Principles',
    url: 'https://refactoringui.com',
    domain: 'refactoringui.com',
    categoryId: '3',
    tags: ['Design', 'UI/UX'],
    createdAt: new Date('2024-01-18'),
    isFavorite: false,
    type: 'article'
  },
  {
    id: '3',
    title: 'TypeScript Handbook',
    url: 'https://typescriptlang.org/docs',
    domain: 'typescriptlang.org',
    categoryId: '2',
    tags: ['TypeScript', 'Docs'],
    note: 'Official documentation',
    createdAt: new Date('2024-01-15'),
    isFavorite: true,
    type: 'document'
  },
  {
    id: '4',
    title: 'CSS Grid Complete Guide',
    url: 'https://css-tricks.com/snippets/css/complete-guide-grid/',
    domain: 'css-tricks.com',
    categoryId: '2',
    tags: ['CSS', 'Layout'],
    createdAt: new Date('2024-01-12'),
    isFavorite: false,
    type: 'article'
  },
  {
    id: '5',
    title: 'Figma Tutorial Series',
    url: 'https://youtube.com/figma',
    domain: 'youtube.com',
    categoryId: '3',
    tags: ['Figma', 'Tutorial'],
    createdAt: new Date('2024-01-10'),
    isFavorite: false,
    type: 'video'
  },
  {
    id: '6',
    title: 'The Design of Everyday Things',
    url: 'https://goodreads.com/book',
    domain: 'goodreads.com',
    categoryId: '4',
    tags: ['Book', 'Design'],
    note: 'Must read for designers',
    createdAt: new Date('2024-01-08'),
    isFavorite: true,
    type: 'article'
  },
]

// Landing Page Component
function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const heroRef = useRef<HTMLDivElement>(null)
  const featuresRef = useRef<HTMLDivElement>(null)
  const howItWorksRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hero animations
      gsap.fromTo('.hero-title span',
        { y: 60, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out', delay: 0.2 }
      )
      gsap.fromTo('.hero-subtitle',
        { y: 40, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', delay: 0.6 }
      )
      gsap.fromTo('.hero-buttons',
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', delay: 0.8 }
      )
      gsap.fromTo('.hero-visual',
        { scale: 0.9, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1, ease: 'power3.out', delay: 0.4 }
      )

      // Feature cards animation
      gsap.fromTo('.feature-card',
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: featuresRef.current,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        }
      )

      // How it works animation
      gsap.fromTo('.step-item',
        { x: -30, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.15,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: howItWorksRef.current,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        }
      )
    })

    return () => ctx.revert()
  }, [])

  const features = [
    {
      icon: <Link2 className="w-8 h-8" />,
      title: 'One-Click Save',
      description: 'Paste any URL and we\'ll automatically fetch the title, preview, and metadata. No typing required!'
    },
    {
      icon: <FolderOpen className="w-8 h-8" />,
      title: 'Smart Categories',
      description: 'Organize resources into custom categories. Switch between them to focus on what matters.'
    },
    {
      icon: <Search className="w-8 h-8" />,
      title: 'Instant Search',
      description: 'Find anything in seconds. Search by title, domain, tags, or even your personal notes.'
    },
    {
      icon: <Tag className="w-8 h-8" />,
      title: 'Tag System',
      description: 'Add tags to resources for flexible organization. Filter by multiple tags at once.'
    },
    {
      icon: <Sparkles className="w-8 h-8" />,
      title: 'Auto Metadata',
      description: 'We automatically extract titles, descriptions, and favicons from any link you save.'
    },
    {
      icon: <Brain className="w-8 h-8" />,
      title: 'Smart Search Agent',
      description: 'Our intelligent agent understands your intent, not just keywords. Finds matches with confidence scores!'
    },
    {
      icon: <Shield className="w-8 h-8" />,
      title: 'Private & Secure',
      description: 'Your data is yours alone. All resources are private and securely stored.'
    }
  ]

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-6 lg:px-12 py-4 flex items-center justify-between bg-[#F4F6F8]/80 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
            <Bookmark className="w-5 h-5 text-white" />
          </div>
          <span className="font-heading font-bold text-xl text-[#0B0D10]">ResourceHub</span>
        </div>
        
        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="nav-link">Features</a>
          <a href="#how-it-works" className="nav-link">How it Works</a>
          <a href="#pricing" className="nav-link">Pricing</a>
        </div>

        <button onClick={onGetStarted} className="btn-primary text-sm py-3 px-6">
          Get Started
        </button>
      </nav>

      {/* Hero Section */}
      <section ref={heroRef} className="min-h-screen pt-24 pb-16 px-6 lg:px-12 flex items-center">
        <div className="max-w-7xl mx-auto w-full grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#7B61FF]/10 text-[#7B61FF] text-sm font-medium">
              <Sparkles className="w-4 h-4" />
              <span>Now with AI-powered organization</span>
            </div>
            
            <h1 className="hero-title font-heading text-5xl lg:text-7xl font-bold text-[#0B0D10] leading-[1.1]">
              <span className="block">Save what</span>
              <span className="block gradient-text">matters.</span>
              <span className="block">Find it fast.</span>
            </h1>
            
            <p className="hero-subtitle text-xl text-[#6B7280] max-w-lg leading-relaxed">
              Your personal library for the web. Save links, organize with categories, 
              add notes, and find anything in seconds.
            </p>
            
            <div className="hero-buttons flex flex-wrap gap-4">
              <button onClick={onGetStarted} className="btn-primary flex items-center gap-2">
                <span>Start for Free</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <button className="btn-secondary flex items-center gap-2">
                <span>Watch Demo</span>
                <div className="w-6 h-6 rounded-full bg-[#7B61FF]/10 flex items-center justify-center">
                  <div className="w-2 h-2 bg-[#7B61FF] rounded-full ml-0.5" />
                </div>
              </button>
            </div>

            <div className="flex items-center gap-6 pt-4">
              <div className="flex -space-x-3">
                {[1,2,3,4].map(i => (
                  <div key={i} className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 border-2 border-white flex items-center justify-center">
                    <User className="w-5 h-5 text-gray-500" />
                  </div>
                ))}
              </div>
              <div>
                <p className="font-semibold text-[#0B0D10]">10,000+ users</p>
                <p className="text-sm text-[#6B7280]">trust ResourceHub daily</p>
              </div>
            </div>
          </div>

          <div className="hero-visual relative">
            <div className="relative z-10 glass-card p-6 space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
                    <Bookmark className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-[#0B0D10]">My Resources</p>
                    <p className="text-sm text-[#6B7280]">24 saved</p>
                  </div>
                </div>
                <button className="floating-action w-10 h-10">
                  <Plus className="w-5 h-5 text-white" />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
                <input 
                  type="text" 
                  placeholder="Search resources..."
                  className="w-full h-12 pl-12 pr-4 bg-[#F4F6F8] rounded-xl text-sm"
                />
              </div>

              <div className="flex gap-2 flex-wrap">
                {['All', 'Development', 'Design', 'Reading'].map((tag, i) => (
                  <span key={tag} className={`category-pill text-xs ${i === 0 ? 'active' : ''}`}>
                    {tag}
                  </span>
                ))}
              </div>

              <div className="space-y-3">
                {MOCK_RESOURCES.slice(0, 3).map(resource => (
                  <div key={resource.id} className="resource-card flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 flex items-center justify-center flex-shrink-0">
                      <Globe className="w-5 h-5 text-[#7B61FF]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-[#0B0D10] truncate">{resource.title}</p>
                      <p className="text-xs text-[#6B7280] truncate">{resource.domain}</p>
                    </div>
                    {resource.isFavorite && <Star className="w-4 h-4 text-amber-400 fill-amber-400" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Decorative elements */}
            <div className="absolute -top-8 -right-8 w-32 h-32 bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 rounded-full blur-2xl" />
            <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-gradient-to-br from-[#9061F9]/20 to-[#C4B5FD]/10 rounded-full blur-2xl" />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section ref={featuresRef} id="features" className="py-24 px-6 lg:px-12">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-2 rounded-full bg-[#7B61FF]/10 text-[#7B61FF] text-sm font-medium mb-4">
              Features
            </span>
            <h2 className="font-heading text-4xl lg:text-5xl font-bold text-[#0B0D10] mb-4">
              Everything you need to <span className="gradient-text">stay organized</span>
            </h2>
            <p className="text-lg text-[#6B7280] max-w-2xl mx-auto">
              Powerful features designed to make saving and finding resources effortless
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <div key={i} className="feature-card group">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#7B61FF]/10 to-[#9061F9]/5 flex items-center justify-center mb-6 text-[#7B61FF] group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="font-heading text-xl font-semibold text-[#0B0D10] mb-3">
                  {feature.title}
                </h3>
                <p className="text-[#6B7280] leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section ref={howItWorksRef} id="how-it-works" className="py-24 px-6 lg:px-12 bg-white/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-2 rounded-full bg-[#7B61FF]/10 text-[#7B61FF] text-sm font-medium mb-4">
              How It Works
            </span>
            <h2 className="font-heading text-4xl lg:text-5xl font-bold text-[#0B0D10] mb-4">
              Get started in <span className="gradient-text">3 simple steps</span>
            </h2>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Save a Link',
                description: 'Paste any URL and we\'ll automatically fetch all the details. Add tags and notes if you want.',
                icon: <Link2 className="w-6 h-6" />
              },
              {
                step: '02',
                title: 'Organize',
                description: 'Create categories and add tags to keep everything organized your way.',
                icon: <FolderOpen className="w-6 h-6" />
              },
              {
                step: '03',
                title: 'Find Instantly',
                description: 'Search by anything - title, domain, tags, or notes. Find what you need in seconds.',
                icon: <Search className="w-6 h-6" />
              }
            ].map((item, i) => (
              <div key={i} className="step-item relative">
                <div className="glass-card p-8 h-full">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-5xl font-heading font-bold text-[#7B61FF]/20">{item.step}</span>
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center text-white">
                      {item.icon}
                    </div>
                  </div>
                  <h3 className="font-heading text-2xl font-semibold text-[#0B0D10] mb-3">
                    {item.title}
                  </h3>
                  <p className="text-[#6B7280] leading-relaxed">
                    {item.description}
                  </p>
                </div>
                {i < 2 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 transform -translate-y-1/2 z-10">
                    <ArrowRight className="w-8 h-8 text-[#7B61FF]/30" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-6 lg:px-12">
        <div className="max-w-4xl mx-auto">
          <div className="glass-card p-12 lg:p-16 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 rounded-full blur-3xl" />
            </div>
            
            <div className="relative z-10">
              <h2 className="font-heading text-4xl lg:text-5xl font-bold text-[#0B0D10] mb-4">
                Ready to organize your <span className="gradient-text">digital life?</span>
              </h2>
              <p className="text-lg text-[#6B7280] mb-8 max-w-xl mx-auto">
                Join thousands of users who trust ResourceHub to keep their online resources organized.
              </p>
              <button onClick={onGetStarted} className="btn-primary text-lg px-10 py-5">
                Get Started for Free
              </button>
              <p className="text-sm text-[#6B7280] mt-4">No credit card required</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 lg:px-12 border-t border-gray-200/50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
              <Bookmark className="w-4 h-4 text-white" />
            </div>
            <span className="font-heading font-bold text-lg text-[#0B0D10]">ResourceHub</span>
          </div>
          <p className="text-sm text-[#6B7280]">© 2024 ResourceHub. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}

// Dashboard Component
function Dashboard({ 
  user, 
  onLogout,
  onCompleteOnboarding 
}: { 
  user: UserData
  onLogout: () => void
  onCompleteOnboarding: () => void
}) {
  const [resources, setResources] = useState<Resource[]>(MOCK_RESOURCES)
  const [categories, setCategories] = useState<Category[]>(MOCK_CATEGORIES)
  const [selectedCategory, setSelectedCategory] = useState<string>('1')
  const [searchQuery, setSearchQuery] = useState('')
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list')
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'favorite'>('date')
  const [filterFavorites, setFilterFavorites] = useState(false)
  const [onboardingStep, setOnboardingStep] = useState(user.isFirstTime ? 1 : 0)
  const [newResource, setNewResource] = useState({
    url: '',
    title: '',
    categoryId: '',
    tags: '',
    note: ''
  })
  const [smartSearchEnabled, setSmartSearchEnabled] = useState(false)
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([])

  // Filtered and sorted resources
  const filteredResources = resources
    .filter(r => {
      const matchesCategory = selectedCategory === '1' || r.categoryId === selectedCategory
      const matchesSearch = !searchQuery || 
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.note && r.note.toLowerCase().includes(searchQuery.toLowerCase()))
      const matchesFavorite = !filterFavorites || r.isFavorite
      return matchesCategory && matchesSearch && matchesFavorite
    })
    .sort((a, b) => {
      if (sortBy === 'date') return b.createdAt.getTime() - a.createdAt.getTime()
      if (sortBy === 'name') return a.title.localeCompare(b.title)
      if (sortBy === 'favorite') return (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0)
      return 0
    })

  // Stats
  const stats = {
    total: resources.length,
    favorites: resources.filter(r => r.isFavorite).length,
    categories: categories.length - 1, // Exclude "All"
    thisWeek: resources.filter(r => {
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      return r.createdAt > weekAgo
    }).length
  }

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = new URL(newResource.url)
      const resource: Resource = {
        id: Date.now().toString(),
        title: newResource.title || url.hostname,
        url: newResource.url,
        domain: url.hostname.replace('www.', ''),
        categoryId: newResource.categoryId || selectedCategory,
        tags: newResource.tags.split(',').map(t => t.trim()).filter(Boolean),
        note: newResource.note,
        createdAt: new Date(),
        isFavorite: false,
        type: 'article'
      }
      setResources([resource, ...resources])
      setNewResource({ url: '', title: '', categoryId: '', tags: '', note: '' })
      setShowAddDialog(false)
      toast.success('Resource added successfully!')
    } catch {
      toast.error('Please enter a valid URL')
    }
  }

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return
    const category: Category = {
      id: Date.now().toString(),
      name: newCategoryName,
      icon: 'Folder',
      count: 0,
      color: '#7B61FF'
    }
    setCategories([...categories, category])
    setNewCategoryName('')
    setShowAddCategory(false)
    toast.success('Category created!')
  }

  const handleDeleteResource = (id: string) => {
    setResources(resources.filter(r => r.id !== id))
    toast.success('Resource deleted')
  }

  const handleToggleFavorite = (id: string) => {
    setResources(resources.map(r => 
      r.id === id ? { ...r, isFavorite: !r.isFavorite } : r
    ))
  }

  const handleNextOnboarding = () => {
    if (onboardingStep < ONBOARDING_STEPS.length) {
      setOnboardingStep(onboardingStep + 1)
    } else {
      setOnboardingStep(0)
      onCompleteOnboarding()
      toast.success('Welcome to ResourceHub! 🎉')
    }
  }

  const handleSkipOnboarding = () => {
    setOnboardingStep(0)
    onCompleteOnboarding()
  }

  const currentStep = ONBOARDING_STEPS.find(s => s.id === onboardingStep)

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      {/* Onboarding Overlay */}
      {onboardingStep > 0 && currentStep && (
        <div className="fixed inset-0 z-[200]">
          <div className="absolute inset-0 bg-black/50" onClick={handleSkipOnboarding} />
          <div 
            className="onboarding-tooltip"
            style={{
              ...(currentStep.position === 'bottom' && { top: '120px', left: '50%', transform: 'translateX(-50%)' }),
              ...(currentStep.position === 'left' && { right: '100px', top: '100px' }),
              ...(currentStep.position === 'right' && { left: '320px', top: '200px' }),
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium text-[#6B7280]">Step {onboardingStep} of {ONBOARDING_STEPS.length}</span>
            </div>
            <h3 className="font-heading text-xl font-semibold text-[#0B0D10] mb-2">
              {currentStep.title}
            </h3>
            <p className="text-[#6B7280] mb-6">
              {currentStep.description}
            </p>
            <div className="flex items-center gap-3">
              <button 
                onClick={handleNextOnboarding}
                className="btn-primary text-sm py-2.5 px-5 flex-1"
              >
                {onboardingStep === ONBOARDING_STEPS.length ? 'Get Started!' : 'Next'}
              </button>
              <button 
                onClick={handleSkipOnboarding}
                className="text-sm text-[#6B7280] hover:text-[#7B61FF] px-3"
              >
                Skip
              </button>
            </div>
            <div className="flex gap-1 mt-4 justify-center">
              {ONBOARDING_STEPS.map((s) => (
                <div 
                  key={s.id}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    s.id === onboardingStep ? 'bg-[#7B61FF]' : 'bg-gray-200'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header 
        id="dashboard-header"
        className={`fixed top-0 left-0 right-0 z-40 px-6 lg:px-8 py-4 flex items-center justify-between bg-white/80 backdrop-blur-xl border-b border-gray-100 transition-all ${
          onboardingStep === 1 ? 'onboarding-highlight' : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
            <Bookmark className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading font-bold text-lg text-[#0B0D10]">ResourceHub</h1>
            <p className="text-xs text-[#6B7280]">Welcome back, {user.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button className="w-10 h-10 rounded-xl hover:bg-gray-100 flex items-center justify-center relative">
            <Bell className="w-5 h-5 text-[#6B7280]" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 flex items-center justify-center">
            <User className="w-5 h-5 text-[#7B61FF]" />
          </div>
          <button 
            onClick={onLogout}
            className="w-10 h-10 rounded-xl hover:bg-red-50 flex items-center justify-center"
          >
            <LogOut className="w-5 h-5 text-[#6B7280]" />
          </button>
        </div>
      </header>

      <div className="pt-20 flex">
        {/* Sidebar */}
        <aside className="w-64 fixed left-0 top-20 bottom-0 bg-white border-r border-gray-100 overflow-y-auto hidden lg:block">
          <div className="p-4">
            <button 
              id="add-resource-btn"
              onClick={() => setShowAddDialog(true)}
              className={`w-full btn-primary flex items-center justify-center gap-2 mb-6 ${
                onboardingStep === 2 ? 'onboarding-highlight' : ''
              }`}
            >
              <Plus className="w-5 h-5" />
              <span>Add Resource</span>
            </button>

            <div 
              id="categories-section"
              className={`space-y-1 ${onboardingStep === 3 ? 'onboarding-highlight' : ''}`}
            >
              <p className="text-xs font-medium text-[#6B7280] uppercase tracking-wider px-4 mb-2">Categories</p>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`sidebar-item w-full ${selectedCategory === cat.id ? 'active' : ''}`}
                >
                  <FolderOpen className="w-4 h-4" style={{ color: cat.color }} />
                  <span className="flex-1 text-left">{cat.name}</span>
                  <span className="text-xs text-[#6B7280]">{cat.count}</span>
                </button>
              ))}
              <button 
                onClick={() => setShowAddCategory(true)}
                className="sidebar-item w-full text-[#7B61FF]"
              >
                <Plus className="w-4 h-4" />
                <span>New Category</span>
              </button>
            </div>

            <div className="mt-8 space-y-1">
              <p className="text-xs font-medium text-[#6B7280] uppercase tracking-wider px-4 mb-2">Quick Filters</p>
              <button 
                onClick={() => setFilterFavorites(!filterFavorites)}
                className={`sidebar-item w-full ${filterFavorites ? 'active' : ''}`}
              >
                <Star className={`w-4 h-4 ${filterFavorites ? 'fill-[#7B61FF]' : ''}`} />
                <span className="flex-1 text-left">Favorites</span>
                <span className="text-xs text-[#6B7280]">{stats.favorites}</span>
              </button>
              <button className="sidebar-item w-full">
                <Clock className="w-4 h-4" />
                <span className="flex-1 text-left">Recent</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 lg:ml-64 p-6 lg:p-8">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Total Resources', value: stats.total, icon: <Bookmark className="w-5 h-5" />, color: '#7B61FF' },
              { label: 'Favorites', value: stats.favorites, icon: <Star className="w-5 h-5" />, color: '#F59E0B' },
              { label: 'Categories', value: stats.categories, icon: <FolderOpen className="w-5 h-5" />, color: '#10B981' },
              { label: 'This Week', value: stats.thisWeek, icon: <TrendingUp className="w-5 h-5" />, color: '#EF4444' },
            ].map((stat, i) => (
              <div key={i} className="stat-card">
                <div className="flex items-center justify-between mb-3">
                  <div 
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: `${stat.color}15`, color: stat.color }}
                  >
                    {stat.icon}
                  </div>
                </div>
                <p className="text-2xl font-heading font-bold text-[#0B0D10]">{stat.value}</p>
                <p className="text-sm text-[#6B7280]">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Search & Filters */}
          <div className="glass-card p-4 mb-6">
            <div className="flex flex-col lg:flex-row gap-4">
              <div 
                id="search-bar"
                className={`relative flex-1 ${onboardingStep === 4 ? 'onboarding-highlight' : ''}`}
              >
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
                <input 
                  type="text" 
                  placeholder={smartSearchEnabled ? "Describe what you're looking for..." : "Search by title, domain, tags, or notes..."}
                  className={`w-full h-12 pl-12 pr-4 bg-[#F4F6F8] rounded-xl text-sm focus:outline-none focus:ring-2 transition-all ${
                    smartSearchEnabled ? 'focus:ring-[#10B981]/30 pr-32' : 'focus:ring-[#7B61FF]/30'
                  }`}
                  value={searchQuery}
                  onChange={(e) => {
                    const query = e.target.value
                    setSearchQuery(query)
                    if (smartSearchEnabled && query.trim()) {
                      const matches = intelligentSearch(resources, query)
                      setSearchMatches(matches)
                    } else {
                      setSearchMatches([])
                    }
                  }}
                />
                {/* Smart Search Toggle */}
                <button
                  id="smart-search-toggle"
                  onClick={() => {
                    setSmartSearchEnabled(!smartSearchEnabled)
                    setSearchMatches([])
                    if (!smartSearchEnabled) {
                      toast.info('Smart Search Agent activated! 🧠')
                    }
                  }}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                    smartSearchEnabled 
                      ? 'bg-gradient-to-r from-[#10B981] to-[#059669] text-white shadow-lg shadow-emerald-500/30' 
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}
                  title={smartSearchEnabled ? 'Smart Search is ON - understands your intent!' : 'Enable Smart Search Agent'}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Smart</span>
                  {smartSearchEnabled && <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />}
                </button>
              </div>
              <div 
                id="filter-section"
                className={`flex items-center gap-2 ${onboardingStep === 5 ? 'onboarding-highlight' : ''}`}
              >
                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="h-12 px-4 bg-[#F4F6F8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7B61FF]/30"
                >
                  <option value="date">Sort by Date</option>
                  <option value="name">Sort by Name</option>
                  <option value="favorite">Sort by Favorite</option>
                </select>
                <div className="flex bg-[#F4F6F8] rounded-xl p-1">
                  <button 
                    onClick={() => setViewMode('list')}
                    className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}
                  >
                    <List className="w-5 h-5 text-[#6B7280]" />
                  </button>
                  <button 
                    onClick={() => setViewMode('grid')}
                    className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-white shadow-sm' : ''}`}
                  >
                    <LayoutGrid className="w-5 h-5 text-[#6B7280]" />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Filters */}
            {(selectedCategory !== '1' || filterFavorites || searchQuery) && (
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100">
                <span className="text-sm text-[#6B7280]">Active filters:</span>
                {selectedCategory !== '1' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#7B61FF]/10 text-[#7B61FF] text-sm rounded-full">
                    {categories.find(c => c.id === selectedCategory)?.name}
                    <button onClick={() => setSelectedCategory('1')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {filterFavorites && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-600 text-sm rounded-full">
                    Favorites
                    <button onClick={() => setFilterFavorites(false)}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 text-gray-600 text-sm rounded-full">
                    "{searchQuery}"
                    <button onClick={() => setSearchQuery('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button 
                  onClick={() => { setSelectedCategory('1'); setFilterFavorites(false); setSearchQuery('') }}
                  className="text-sm text-[#7B61FF] hover:underline ml-auto"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Smart Search Results */}
          {smartSearchEnabled && searchQuery && searchMatches.length > 0 && (
            <div className="mb-4 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
              <div className="flex items-center gap-2 mb-3">
                <Brain className="w-5 h-5 text-emerald-600" />
                <span className="font-medium text-emerald-800">Smart Search Results</span>
                <span className="text-sm text-emerald-600">({searchMatches.length} matches found)</span>
              </div>
              <p className="text-sm text-emerald-700">
                The agent analyzed your query and ranked results by relevance confidence.
              </p>
            </div>
          )}

          {/* Resources List */}
          {smartSearchEnabled && searchQuery ? (
            // Smart Search Results with Confidence
            searchMatches.length > 0 ? (
              <div className="space-y-3">
                {searchMatches.map((match, index) => (
                  <div 
                    key={match.resource.id} 
                    className="resource-card group relative overflow-hidden"
                    style={{
                      borderLeft: `4px solid ${
                        match.confidence >= 80 ? '#10B981' : 
                        match.confidence >= 50 ? '#F59E0B' : '#6B7280'
                      }`
                    }}
                  >
                    {/* Confidence Badge */}
                    <div className="absolute top-3 right-3 flex items-center gap-2">
                      <div className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 ${
                        match.confidence >= 80 ? 'bg-emerald-100 text-emerald-700' :
                        match.confidence >= 50 ? 'bg-amber-100 text-amber-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        <Target className="w-3 h-3" />
                        <span>{match.confidence}% match</span>
                      </div>
                      {index === 0 && match.confidence >= 80 && (
                        <span className="px-2 py-0.5 bg-gradient-to-r from-[#7B61FF] to-[#9061F9] text-white text-xs rounded-full flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Best Match
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-4 p-4 pr-32">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 flex items-center justify-center flex-shrink-0">
                        <Globe className="w-6 h-6 text-[#7B61FF]" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2">
                          <h3 className="font-medium text-[#0B0D10] truncate flex-1">{match.resource.title}</h3>
                          <button 
                            onClick={() => handleToggleFavorite(match.resource.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Star className={`w-4 h-4 ${match.resource.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-[#6B7280]'}`} />
                          </button>
                        </div>
                        <p className="text-sm text-[#6B7280] truncate">{match.resource.domain}</p>
                        
                        {/* Match Reasons */}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {match.matchReasons.map((reason, i) => (
                            <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#7B61FF]/10 text-[#7B61FF] text-xs rounded-full">
                              <Lightbulb className="w-3 h-3" />
                              {reason}
                            </span>
                          ))}
                        </div>
                        
                        {match.resource.note && (
                          <p className="text-sm text-[#6B7280] mt-2 flex items-start gap-1.5">
                            <FileText className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                            <span className="line-clamp-2">{match.resource.note}</span>
                          </p>
                        )}
                        
                        <div className="flex items-center gap-2 mt-3 flex-wrap">
                          {match.resource.tags.map(tag => (
                            <span key={tag} className="tag-badge">{tag}</span>
                          ))}
                          <span className="text-xs text-[#6B7280]">
                            {match.resource.createdAt.toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <a 
                          href={match.resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-[#7B61FF]/10 rounded-lg transition-colors"
                          title="Open link"
                        >
                          <ExternalLink className="w-4 h-4 text-[#6B7280]" />
                        </a>
                        <button 
                          onClick={() => handleDeleteResource(match.resource.id)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </div>

                    {/* Confidence Progress Bar */}
                    <div className="px-4 pb-3">
                      <div className="flex items-center justify-between text-xs text-[#6B7280] mb-1">
                        <span>Relevance Score</span>
                        <span className="font-medium">{match.confidence}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            match.confidence >= 80 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' :
                            match.confidence >= 50 ? 'bg-gradient-to-r from-amber-400 to-amber-500' :
                            'bg-gradient-to-r from-gray-400 to-gray-500'
                          }`}
                          style={{ width: `${match.confidence}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : searchQuery ? (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Brain className="w-10 h-10 text-emerald-500" />
                </div>
                <h3 className="font-heading text-xl font-semibold text-[#0B0D10] mb-2">
                  No intelligent matches found
                </h3>
                <p className="text-[#6B7280] text-center max-w-md mb-4">
                  The Smart Agent couldn't find strong matches for "{searchQuery}". 
                  Try using different keywords or disable Smart Search for basic matching.
                </p>
                <button 
                  onClick={() => setSmartSearchEnabled(false)}
                  className="btn-secondary text-sm"
                >
                  Switch to Basic Search
                </button>
              </div>
            ) : null
          ) : filteredResources.length > 0 ? (
            <div className={viewMode === 'grid' ? 'grid md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-3'}>
              {filteredResources.map(resource => (
                <div key={resource.id} className={`resource-card group ${viewMode === 'grid' ? 'flex flex-col' : 'flex items-center gap-4'}`}>
                  <div className={`${viewMode === 'grid' ? 'w-12 h-12 mb-4' : 'w-12 h-12'} rounded-xl bg-gradient-to-br from-[#7B61FF]/20 to-[#9061F9]/10 flex items-center justify-center flex-shrink-0`}>
                    <Globe className="w-6 h-6 text-[#7B61FF]" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <h3 className="font-medium text-[#0B0D10] truncate flex-1">{resource.title}</h3>
                      <button 
                        onClick={() => handleToggleFavorite(resource.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Star className={`w-4 h-4 ${resource.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-[#6B7280]'}`} />
                      </button>
                    </div>
                    <p className="text-sm text-[#6B7280] truncate">{resource.domain}</p>
                    
                    {resource.note && (
                      <p className="text-sm text-[#6B7280] mt-2 flex items-start gap-1.5">
                        <FileText className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        <span className="line-clamp-2">{resource.note}</span>
                      </p>
                    )}
                    
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      {resource.tags.map(tag => (
                        <span key={tag} className="tag-badge">{tag}</span>
                      ))}
                      <span className="text-xs text-[#6B7280]">
                        {resource.createdAt.toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className={`flex items-center gap-1 ${viewMode === 'grid' ? 'mt-4 pt-4 border-t border-gray-100' : ''}`}>
                    <a 
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 hover:bg-[#7B61FF]/10 rounded-lg transition-colors"
                      title="Open link"
                    >
                      <ExternalLink className="w-4 h-4 text-[#6B7280]" />
                    </a>
                    <button 
                      onClick={() => handleDeleteResource(resource.id)}
                      className="p-2 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">
                <Search className="w-10 h-10 text-[#7B61FF]" />
              </div>
              <h3 className="font-heading text-xl font-semibold text-[#0B0D10] mb-2">
                No resources found
              </h3>
              <p className="text-[#6B7280] text-center max-w-md mb-6">
                {searchQuery 
                  ? `No results for "${searchQuery}". Try a different search term.`
                  : 'Start building your collection by adding your first resource!'}
              </p>
              {!searchQuery && (
                <button onClick={() => setShowAddDialog(true)} className="btn-primary">
                  <Plus className="w-5 h-5 mr-2" />
                  Add Resource
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile FAB */}
      <button 
        onClick={() => setShowAddDialog(true)}
        className="lg:hidden fixed bottom-6 right-6 floating-action z-30"
      >
        <Plus className="w-6 h-6 text-white" />
      </button>

      {/* Add Resource Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="glass-card border-0 max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
                <Plus className="w-5 h-5 text-white" />
              </div>
              Add New Resource
            </DialogTitle>
            <DialogDescription>
              Paste a URL and we'll fetch all the details automatically
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddResource} className="space-y-5 mt-4">
            <div>
              <Label htmlFor="url" className="text-[#0B0D10]">URL *</Label>
              <div className="relative mt-1.5">
                <Link2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
                <Input 
                  id="url" 
                  type="url" 
                  placeholder="https://example.com/article"
                  className="pl-12 h-12 rounded-xl border-gray-200 focus:border-[#7B61FF] focus:ring-[#7B61FF]/20"
                  value={newResource.url}
                  onChange={e => setNewResource({...newResource, url: e.target.value})}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="title" className="text-[#0B0D10]">Title (optional)</Label>
              <Input 
                id="title" 
                type="text" 
                placeholder="We'll auto-fetch this"
                className="mt-1.5 h-12 rounded-xl border-gray-200 focus:border-[#7B61FF] focus:ring-[#7B61FF]/20"
                value={newResource.title}
                onChange={e => setNewResource({...newResource, title: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="category" className="text-[#0B0D10]">Category</Label>
              <select 
                id="category"
                value={newResource.categoryId}
                onChange={e => setNewResource({...newResource, categoryId: e.target.value})}
                className="w-full mt-1.5 h-12 px-4 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:border-[#7B61FF] focus:ring-2 focus:ring-[#7B61FF]/20"
              >
                <option value="">Select a category</option>
                {categories.filter(c => c.id !== '1').map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="tags" className="text-[#0B0D10]">Tags</Label>
              <div className="relative mt-1.5">
                <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
                <Input 
                  id="tags" 
                  type="text" 
                  placeholder="react, tutorial, javascript (comma separated)"
                  className="pl-12 h-12 rounded-xl border-gray-200 focus:border-[#7B61FF] focus:ring-[#7B61FF]/20"
                  value={newResource.tags}
                  onChange={e => setNewResource({...newResource, tags: e.target.value})}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="note" className="text-[#0B0D10]">Note</Label>
              <Textarea 
                id="note" 
                placeholder="Add a personal note about this resource..."
                className="mt-1.5 rounded-xl border-gray-200 focus:border-[#7B61FF] focus:ring-[#7B61FF]/20 min-h-[100px]"
                value={newResource.note}
                onChange={e => setNewResource({...newResource, note: e.target.value})}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setShowAddDialog(false)}
                className="flex-1 h-12 rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="flex-1 h-12 rounded-xl bg-gradient-to-r from-[#7B61FF] to-[#9061F9] hover:opacity-90"
              >
                <Plus className="w-5 h-5 mr-2" />
                Save Resource
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Dialog */}
      <Dialog open={showAddCategory} onOpenChange={setShowAddCategory}>
        <DialogContent className="glass-card border-0 max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">New Category</DialogTitle>
            <DialogDescription>Create a new category to organize your resources</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCategory} className="space-y-4 mt-4">
            <div>
              <Label htmlFor="catName">Category Name</Label>
              <div className="relative mt-1.5">
                <FolderOpen className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
                <Input 
                  id="catName" 
                  type="text" 
                  placeholder="e.g., Work, Personal, Research"
                  className="pl-12 h-12 rounded-xl"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex gap-3">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setShowAddCategory(false)}
                className="flex-1 h-12 rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="flex-1 h-12 rounded-xl bg-gradient-to-r from-[#7B61FF] to-[#9061F9]"
              >
                <Plus className="w-5 h-5 mr-2" />
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Auth Dialog Component
function AuthDialog({ 
  open, 
  onClose, 
  onLogin 
}: { 
  open: boolean
  onClose: () => void
  onLogin: (user: UserData) => void 
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    
    // Simulate API call
    setTimeout(() => {
      const user: UserData = {
        id: '1',
        email: 'user@example.com',
        name: 'Alex',
        isFirstTime: mode === 'signup',
        onboardingStep: mode === 'signup' ? 1 : 0
      }
      onLogin(user)
      setIsLoading(false)
      onClose()
      toast.success(mode === 'signup' ? 'Welcome to ResourceHub! 🎉' : 'Welcome back!')
    }, 1000)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="glass-card border-0 max-w-md p-0 overflow-hidden">
        <div className="p-8">
          <DialogHeader className="mb-6">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7B61FF] to-[#9061F9] flex items-center justify-center">
                <Bookmark className="w-8 h-8 text-white" />
              </div>
            </div>
            <DialogTitle className="font-heading text-2xl text-center">
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </DialogTitle>
            <DialogDescription className="text-center">
              {mode === 'signup' 
                ? 'Start organizing your digital life today' 
                : 'Sign in to access your resources'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input 
                  id="name" 
                  type="text" 
                  placeholder="Your name"
                  className="mt-1.5 h-12 rounded-xl"
                  required
                />
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input 
                id="email" 
                type="email" 
                placeholder="you@example.com"
                className="mt-1.5 h-12 rounded-xl"
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input 
                id="password" 
                type="password" 
                placeholder="••••••••"
                className="mt-1.5 h-12 rounded-xl"
                required
              />
            </div>
            <Button 
              type="submit" 
              disabled={isLoading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#7B61FF] to-[#9061F9] hover:opacity-90 mt-2"
            >
              {isLoading ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {mode === 'signup' ? 'Create Account' : 'Sign In'}
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-[#6B7280]">
              {mode === 'signup' ? 'Already have an account?' : "Don't have an account?"}
              <button 
                type="button"
                onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}
                className="ml-1 text-[#7B61FF] font-medium hover:underline"
              >
                {mode === 'signup' ? 'Sign in' : 'Sign up'}
              </button>
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs text-center text-[#6B7280]">
              By continuing, you agree to our Terms of Service and Privacy Policy
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Main App Component
function App() {
  const [user, setUser] = useState<UserData | null>(null)
  const [showAuth, setShowAuth] = useState(false)

  const handleLogin = (userData: UserData) => {
    setUser(userData)
  }

  const handleLogout = () => {
    setUser(null)
    toast.success('Logged out successfully')
  }

  const handleCompleteOnboarding = () => {
    if (user) {
      setUser({ ...user, isFirstTime: false, onboardingStep: 0 })
    }
  }

  return (
    <>
      {!user ? (
        <LandingPage onGetStarted={() => setShowAuth(true)} />
      ) : (
        <Dashboard 
          user={user} 
          onLogout={handleLogout}
          onCompleteOnboarding={handleCompleteOnboarding}
        />
      )}
      <AuthDialog 
        open={showAuth} 
        onClose={() => setShowAuth(false)} 
        onLogin={handleLogin}
      />
    </>
  )
}

export default App
