from lxml import etree

from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install')
class TestVenderMessaging(TransactionCase):
    def test_admin_settings(self):
        settings = self.env['res.config.settings']
        arch = etree.fromstring(settings.get_view(
            self.env.ref('base.res_config_settings_view_form').id, 'form')['arch'])
        setting = arch.xpath("//setting[@id='vender_mail_delivery']")
        self.assertEqual(len(setting), 1)
        self.assertTrue(setting[0].xpath(
            f".//button[@name='{self.env.ref('mail.action_view_mail_mail').id}']"))
        for name in ('tenor_api_key', 'google_translate_api_key', 'sfu_server_key',
                     'twilio_account_token'):
            self.assertTrue(arch.xpath(f"//field[@name='{name}'][@password='True']"), name)
        self.assertEqual(self.env.ref('mail.action_view_mail_mail').res_model, 'mail.mail')

    def test_fresh_provider_defaults(self):
        values = self.env['res.config.settings'].default_get([
            'external_email_server_default', 'use_tenor_api',
            'use_google_translate_api', 'use_call_server'])
        self.assertFalse(any(values.values()), values)
        self.assertFalse(self.env.ref('mail.ir_cron_module_update_notification').active)
