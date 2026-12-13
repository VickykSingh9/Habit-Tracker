import {
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Dumbbell,
  Heart,
  Leaf,
  Moon,
  Music,
  Sparkles,
  Sun,
  Target,
} from 'lucide-react'
import type { HabitIconId } from '../types/habit'

interface HabitIconProps {
  icon: HabitIconId
  className?: string
  style?: React.CSSProperties
}

export function HabitIcon({ icon, className = 'h-5 w-5', style }: HabitIconProps) {
  switch (icon) {
    case 'book':
      return <BookOpen className={className} style={style} />
    case 'dumbbell':
      return <Dumbbell className={className} style={style} />
    case 'moon':
      return <Moon className={className} style={style} />
    case 'brain':
      return <Brain className={className} style={style} />
    case 'droplet':
      return <Droplets className={className} style={style} />
    case 'heart':
      return <Heart className={className} style={style} />
    case 'code':
      return <Code2 className={className} style={style} />
    case 'sun':
      return <Sun className={className} style={style} />
    case 'music':
      return <Music className={className} style={style} />
    case 'leaf':
      return <Leaf className={className} style={style} />
    case 'target':
      return <Target className={className} style={style} />
    case 'sparkles':
    default:
      return <Sparkles className={className} style={style} />
  }
}
