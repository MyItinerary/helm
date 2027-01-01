'use client'

import {
  Alert, Button, Col, Form, FormControl, InputGroup, Row, Spinner,
} from 'react-bootstrap'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUser } from '@fortawesome/free-regular-svg-icons'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import InputGroupText from 'react-bootstrap/InputGroupText'
import PasswordInput from '@/components/Form/PasswordInput'
import { login } from '@/lib/auth'
import { safeCallbackPath } from '@/lib/safe-url'
import { useAuthStore } from '@/store/auth.store'

export default function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const setAuth = useAuthStore((s) => s.setAuth)

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    setSubmitting(true)
    setError('')

    try {
      const email = formData.get('email') as string
      const password = formData.get('password') as string
      const { admin, role } = await login(email, password)
      setAuth(admin, role)
      router.push(safeCallbackPath(callbackUrl))
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(message ?? 'Invalid credentials. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <>
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Form onSubmit={handleLogin}>
        <InputGroup className="mb-3">
          <InputGroupText>
            <FontAwesomeIcon icon={faUser} fixedWidth />
          </InputGroupText>
          <FormControl
            name="email"
            type="email"
            required
            disabled={submitting}
            placeholder="Email address"
            aria-label="Email"
          />
        </InputGroup>

        <PasswordInput
          withLockIcon
          className="mb-4"
          name="password"
          required
          disabled={submitting}
          placeholder="Password"
          aria-label="Password"
        />

        <Row className="align-items-center">
          <Col xs={6}>
            <Button className="px-4" variant="primary" type="submit" disabled={submitting}>
              {submitting ? <Spinner size="sm" /> : 'Login'}
            </Button>
          </Col>
        </Row>
      </Form>
    </>
  )
}
