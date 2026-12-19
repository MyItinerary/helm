'use client'

import {
  Alert, Button, Card, CardBody, CardHeader, Form, Spinner,
} from 'react-bootstrap'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCreditCard, faGear, faLock } from '@fortawesome/free-solid-svg-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import PasswordInput from '@/components/Form/PasswordInput'
import { adminService } from '@/services/admin.service'
import { useAuthStore } from '@/store/auth.store'
import type { PaymentProviderSetting } from '@/types'

function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')

  const { mutate, isPending } = useMutation({
    mutationFn: () => adminService.changePassword({
      current_password: currentPassword,
      new_password: newPassword,
    }),
    onSuccess: () => {
      toast.success('Password changed')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setError('')
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(message ?? 'Failed to change password')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters')
      return
    }
    mutate()
  }

  const canSubmit = currentPassword && newPassword && confirmPassword && !isPending

  return (
    <Card className="mb-4">
      <CardHeader>
        <FontAwesomeIcon icon={faLock} className="me-2" />
        Change Password
      </CardHeader>
      <CardBody>
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError('')}>
            {error}
          </Alert>
        )}
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3" controlId="current-password">
            <Form.Label>Current password</Form.Label>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Form.Group>
          <Form.Group className="mb-3" controlId="new-password">
            <Form.Label>New password</Form.Label>
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
            <Form.Text className="text-muted">At least 8 characters.</Form.Text>
          </Form.Group>
          <Form.Group className="mb-3" controlId="confirm-password">
            <Form.Label>Confirm new password</Form.Label>
            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Form.Group>
          <Button type="submit" disabled={!canSubmit}>
            {isPending ? <Spinner size="sm" /> : 'Change Password'}
          </Button>
        </Form>
      </CardBody>
    </Card>
  )
}

const PROVIDER_OPTIONS: { value: PaymentProviderSetting['payment_provider']; label: string; help: string }[] = [
  {
    value: 'nomba',
    label: 'Nomba',
    help: 'Every new booking pays through Nomba, in any currency. International cards only work once Nomba has enabled them on the account.',
  },
  {
    value: 'legacy',
    label: 'Paystack and Stripe',
    help: 'New NGN bookings pay through Paystack and every other currency through Stripe.',
  },
]

function PaymentProviderCard() {
  const queryClient = useQueryClient()
  const isSuperAdmin = useAuthStore((s) => s.role) === 'superadmin'
  const [error, setError] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['payment-provider'],
    queryFn: adminService.getPaymentProvider,
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (value: PaymentProviderSetting['payment_provider']) => adminService.setPaymentProvider(value),
    onSuccess: (updated) => {
      queryClient.setQueryData(['payment-provider'], updated)
      setError('')
      toast.success('Payment provider updated. New bookings use it straight away.')
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(message ?? 'Failed to update the payment provider')
    },
  })

  return (
    <Card className="mb-4">
      <CardHeader>
        <FontAwesomeIcon icon={faCreditCard} className="me-2" />
        Payment provider
      </CardHeader>
      <CardBody>
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError('')}>
            {error}
          </Alert>
        )}
        {isLoading || !data ? (
          <Spinner size="sm" />
        ) : (
          <>
            {data.nomba_configured === false && (
              <Alert variant="warning">
                Nomba credentials are not set on the server yet, so Nomba checkouts will fail.
              </Alert>
            )}
            {data.nomba_environment && (
              <p className="text-muted">
                Nomba is connected to its <strong>{data.nomba_environment}</strong> environment.
              </p>
            )}
            <Form>
              {PROVIDER_OPTIONS.map((option) => (
                <Form.Check
                  key={option.value}
                  type="radio"
                  id={`payment-provider-${option.value}`}
                  name="payment-provider"
                  className="mb-3"
                  disabled={!isSuperAdmin || isPending}
                  checked={data.payment_provider === option.value}
                  onChange={() => mutate(option.value)}
                  label={(
                    <>
                      <strong>{option.label}</strong>
                      <div className="text-muted small">{option.help}</div>
                    </>
                  )}
                />
              ))}
            </Form>
            {!isSuperAdmin && (
              <p className="text-muted small mb-0">Only superadmins can change this.</p>
            )}
          </>
        )}
      </CardBody>
    </Card>
  )
}

export default function SettingsPage() {
  return (
    <div>
      <h4 className="mb-4">Settings</h4>

      <ChangePasswordCard />

      <PaymentProviderCard />

      <Card>
        <CardHeader>
          <FontAwesomeIcon icon={faGear} className="me-2" />
          Platform Configuration
        </CardHeader>
        <CardBody>
          <p className="text-muted mb-0">
            Platform settings and configuration options will be available here.
            This section is reserved for future development.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}
