'use client'

import { useState, useCallback } from 'react'
import { Users, Code, Briefcase, Eye } from 'lucide-react'

export type Persona = 'executive' | 'pm' | 'developer' | 'architect'

interface PersonaSelectorProps {
  currentPersona: Persona
  onPersonaChange: (persona: Persona) => void
}

const PERSONAS = [
  {
    id: 'executive' as const,
    label: 'Executive',
    icon: Eye,
    description: 'High-level overview, business metrics, key features',
    color: 'purple',
  },
  {
    id: 'pm' as const,
    label: 'Product Manager',
    icon: Briefcase,
    description: 'User flows, features, requirements, roadmap',
    color: 'blue',
  },
  {
    id: 'developer' as const,
    label: 'Developer',
    icon: Code,
    description: 'Code structure, APIs, implementation details',
    color: 'green',
  },
  {
    id: 'architect' as const,
    label: 'Architect',
    icon: Users,
    description: 'System design, patterns, dependencies, scalability',
    color: 'orange',
  },
]

export function PersonaSelector({ currentPersona, onPersonaChange }: PersonaSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)

  const current = PERSONAS.find((p) => p.id === currentPersona) || PERSONAS[2]

  const Icon = current.icon

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
        style={{
          backgroundColor: `var(--${current.color}-600)`,
          color: 'white',
        }}
      >
        <Icon className="w-3.5 h-3.5" />
        <span>{current.label}</span>
        <span className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-64 bg-neutral-900 border border-neutral-800 rounded-md shadow-lg z-50">
          <div className="p-2">
            <div className="text-[10px] text-neutral-500 uppercase tracking-wider mb-2 px-2">
              View Mode
            </div>
            {PERSONAS.map((persona) => {
              const PersonaIcon = persona.icon
              const isActive = persona.id === currentPersona
              return (
                <button
                  key={persona.id}
                  onClick={() => {
                    onPersonaChange(persona.id)
                    setIsOpen(false)
                  }}
                  className={`w-full text-left px-2 py-2 rounded text-xs transition-colors ${
                    isActive
                      ? 'bg-neutral-800 text-white'
                      : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <PersonaIcon className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-medium">{persona.label}</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">
                        {persona.description}
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// Helper function to get visible tabs based on persona
export function getVisibleTabs(persona: Persona): string[] {
  switch (persona) {
    case 'executive':
      return ['domain', 'tour']
    case 'pm':
      return ['domain', 'tour', 'impact']
    case 'developer':
      return ['ai', 'search', 'layers', 'impact']
    case 'architect':
      return ['domain', 'tour', 'layers', 'search', 'impact']
    default:
      return ['ai', 'domain', 'tour', 'search', 'layers', 'impact']
  }
}

// Helper function to get graph complexity based on persona
export function getGraphComplexity(persona: Persona): 'simple' | 'medium' | 'detailed' {
  switch (persona) {
    case 'executive':
      return 'simple'
    case 'pm':
      return 'simple'
    case 'developer':
      return 'detailed'
    case 'architect':
      return 'detailed'
    default:
      return 'medium'
  }
}