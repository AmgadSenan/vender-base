# -*- coding: utf-8 -*-
from unittest.mock import patch

from odoo.tests.common import tagged, TransactionCase


@tagged('at_install', '-post_install')  # LEGACY at_install
class TestUpdateNotification(TransactionCase):
    def test_user_count(self):
        ping_msg = self.env['publisher_warranty.contract'].with_context(active_test=False)._get_message()
        user_count = self.env['res.users'].search_count([('active', '=', True)])
        self.assertEqual(ping_msg.get('nbr_users'), user_count, 'Update Notification: Users count is badly computed in ping message')
        share_user_count = self.env['res.users'].search_count([('active', '=', True), ('share', '=', True)])
        self.assertEqual(ping_msg.get('nbr_share_users'), share_user_count, 'Update Notification: Portal Users count is badly computed in ping message')

    def test_vender_publisher_notification_offline(self):
        publisher = self.env['publisher_warranty.contract']
        cron = self.env.ref('mail.ir_cron_module_update_notification')
        self.assertFalse(cron.active)
        params = self.env['ir.config_parameter'].sudo()
        before = params.get_str('database.enterprise_code')
        with patch('requests.post', side_effect=AssertionError("Unexpected publisher request")) as post:
            self.assertTrue(publisher.update_notification())
            self.assertTrue(publisher.update_notification(cron_mode=False))
            post.assert_not_called()
        self.assertEqual(params.get_str('database.enterprise_code'), before)
