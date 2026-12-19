'use client'

import { Button, Form, Spinner } from 'react-bootstrap'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { Category } from '@/types'

interface InterestTagsFieldProps {
  // Active categories of type "interest": parents and their subcategories.
  categories: Category[]
  loading: boolean
  value: string[]
  onChange: (next: string[]) => void
}

/**
 * The tags in the order the website saves them: each category's slug, then the
 * slugs of its picked subcategories. A subcategory brings its category with it.
 * Categories keep the order they were picked in. Tags that aren't interest
 * categories (older ones) stay, at the end.
 */
export function orderInterestTags(categories: Category[], tags: string[]): string[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]))
  const byId = new Map(categories.map((c) => [c.id, c]))
  const parentOrder: Category[] = []
  tags.forEach((tag) => {
    const category = bySlug.get(tag)
    if (!category) return
    const parent = category.parent_id == null ? category : byId.get(category.parent_id)
    if (parent && parent.parent_id == null && !parentOrder.includes(parent)) parentOrder.push(parent)
  })
  const picked = new Set(tags)
  const ordered = parentOrder.flatMap((parent) => [
    parent.slug,
    ...categories.filter((c) => c.parent_id === parent.id && picked.has(c.slug)).map((c) => c.slug),
  ])
  return [...ordered, ...tags.filter((tag) => !bySlug.has(tag))]
}

// The website's category and subcategory pages show an experience when its
// interest_tags include that category's slug, so tags are picked from the live
// interest categories (Categories admin page) rather than a fixed list.
export default function InterestTagsField({ categories, loading, value, onChange }: InterestTagsFieldProps) {
  if (loading) return <Spinner size="sm" />

  const parents = categories.filter((c) => c.parent_id === null)
  const childrenOf = (id: number) => categories.filter((c) => c.parent_id === id)
  const known = new Set(categories.map((c) => c.slug))
  // Tags from before the interest categories existed (culture, food, ...).
  const older = value.filter((tag) => !known.has(tag))
  // Picked categories, in the order they were picked.
  const pickedParents = orderInterestTags(categories, value)
    .map((slug) => parents.find((p) => p.slug === slug))
    .filter((p): p is Category => !!p)

  const commit = (next: string[]) => onChange(orderInterestTags(categories, next))
  const toggleCategory = (parent: Category) => {
    if (!pickedParents.includes(parent)) {
      commit([...value, parent.slug])
      return
    }
    // Dropping a category drops its subcategories too.
    const drop = new Set([parent.slug, ...childrenOf(parent.id).map((c) => c.slug)])
    commit(value.filter((tag) => !drop.has(tag)))
  }
  const toggleSubcategory = (child: Category) => commit(
    value.includes(child.slug) ? value.filter((tag) => tag !== child.slug) : [...value, child.slug],
  )
  const removeOlder = (tag: string) => onChange(value.filter((v) => v !== tag))

  const pill = (key: string, label: string, selected: boolean, onClick: () => void) => (
    <Button
      key={key}
      type="button"
      size="sm"
      variant={selected ? 'primary' : 'outline-secondary'}
      className="rounded-pill d-inline-flex align-items-center gap-1"
      aria-pressed={selected}
      onClick={onClick}
    >
      {label}
      {selected && <FontAwesomeIcon icon={faXmark} size="xs" />}
    </Button>
  )

  return (
    <>
      <Form.Group className="mb-3">
        <Form.Label>Category</Form.Label>
        {parents.length === 0 ? (
          <p className="small text-muted mb-0">
            No interest categories yet. Add them on the Categories page (type &quot;interest&quot;).
          </p>
        ) : (
          <div className="d-flex flex-wrap gap-2">
            {parents.map((parent) => pill(parent.slug, parent.text, pickedParents.includes(parent), () => toggleCategory(parent)))}
          </div>
        )}
        <Form.Text className="text-muted">Pick one or more. The website lists the experience under each one.</Form.Text>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Subcategory</Form.Label>
        {pickedParents.length === 0 && (
          <p className="small text-muted mb-0">Pick a category first.</p>
        )}
        {pickedParents.map((parent) => {
          const children = childrenOf(parent.id)
          return (
            <div key={parent.id} className="mb-2">
              <div className="small text-muted mb-1">{parent.text}</div>
              {children.length === 0 ? (
                <p className="small text-muted mb-0">No subcategories.</p>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {children.map((child) => pill(child.slug, child.text, value.includes(child.slug), () => toggleSubcategory(child)))}
                </div>
              )}
            </div>
          )
        })}
        <Form.Text className="text-muted d-block">
          Optional. The website&apos;s subcategory pages only show experiences tagged with them.
        </Form.Text>
      </Form.Group>

      {older.length > 0 && (
        <div className="mb-3">
          <div className="small text-muted mb-1">
            Older tags. The website doesn&apos;t list these under a category; pick categories above, then remove them.
          </div>
          <div className="d-flex flex-wrap gap-2">
            {older.map((tag) => (
              <Button
                key={tag}
                type="button"
                size="sm"
                variant="outline-warning"
                className="rounded-pill d-inline-flex align-items-center gap-1"
                aria-label={`Remove ${tag}`}
                onClick={() => removeOlder(tag)}
              >
                {tag}
                <FontAwesomeIcon icon={faXmark} size="xs" />
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
