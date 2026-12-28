import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { GroupedCombobox, type ComboboxOption } from '@/components/ui/GroupedCombobox'
import { TASK_PRESET_CATEGORIES, type TaskPreset } from '@/constants/taskPresets'
import { TaskImportance } from '@/types/task'
import { RANK_THEME } from '@/constants/rankTheme'

interface TaskPresetComboboxProps {
  value: string
  /** Called when a preset is selected — provides both title and importance */
  onPresetSelect: (title: string, importance: TaskImportance) => void
  /** Called when the user simply types in the input */
  onTitleChange: (title: string) => void
}

function renderOption(option: ComboboxOption<TaskPreset>, isHighlighted: boolean) {
  const theme = RANK_THEME[option.data.importance]
  return (
    <div
      className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors duration-100 ${
        isHighlighted
          ? 'bg-sl-blue/10 border-l-2 border-sl-blue'
          : 'border-l-2 border-transparent hover:bg-sl-gray-light/20'
      }`}
    >
      {/* Rank badge */}
      <span
        className={`shrink-0 w-7 h-7 flex items-center justify-center text-sm font-bold ${theme.badgeClasses}`}
      >
        {theme.label}
      </span>

      {/* Title + description */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-sl-silver font-medium leading-tight truncate">
          {option.label}
        </p>
        <p className="text-sm text-sl-silver-muted leading-snug truncate mt-0.5">
          {option.data.description}
        </p>
      </div>
    </div>
  )
}

export function TaskPresetCombobox({
  value,
  onPresetSelect,
  onTitleChange,
}: TaskPresetComboboxProps) {
  const { t } = useTranslation()
  const groups = useMemo(
    () =>
      TASK_PRESET_CATEGORIES.map((cat) => ({
        id: cat.id,
        label: t(`presets.${cat.id}`, { defaultValue: cat.label }),
        emoji: cat.emoji,
        options: cat.presets.map((preset, i) => {
          const id = `${cat.id}-${i}`
          const data = { ...preset, title: t(`presets.${id}.0`, { defaultValue: preset.title }), description: t(`presets.${id}.1`, { defaultValue: preset.description }) }
          return { id, label: data.title, data }
        }),
      })),
    [t],
  )

  // Match on title or description
  const filterFn = (option: ComboboxOption<TaskPreset>, query: string) => {
    const q = query.toLowerCase()
    return (
      option.data.title.toLowerCase().includes(q) ||
      option.data.description.toLowerCase().includes(q)
    )
  }

  return (
    <GroupedCombobox
      groups={groups}
      value={value}
      onInputChange={onTitleChange}
      onSelect={(opt) => onPresetSelect(opt.data.title, opt.data.importance)}
      placeholder={t('tasks.questNamePlaceholder')}
      autoFocus
      inputClassName="w-full bg-white/5 border border-sl-gray-muted px-4 py-3 text-sl-silver placeholder:text-sl-silver-dark focus:outline-none focus:border-sl-blue focus:shadow-[0_0_10px_rgba(0,163,255,0.3)] transition-all"
      renderOption={renderOption}
      filterFn={filterFn}
      maxDropdownHeight="300px"
      emptyMessage={t('presets.none')}
    />
  )
}
