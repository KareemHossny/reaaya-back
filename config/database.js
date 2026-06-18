const supabase = require('./supabase');
const bcrypt = require('bcryptjs');

const connectDB = async () => {
  try {
    const { error } = await supabase.from('users').select('id').limit(1);
    if (error) throw error;
    console.log('Supabase PostgreSQL Connected successfully');
    await createAdminUser();
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

const createAdminUser = async () => {
  try {
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', process.env.ADMIN_EMAIL)
      .maybeSingle();

    if (!existing) {
      const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
      const { error } = await supabase.from('users').insert({
        name: 'System Admin',
        email: process.env.ADMIN_EMAIL,
        password: hashedPassword,
        role: 'admin',
        auth_provider: 'local'
      });
      if (error) throw error;
      console.log('Admin user created successfully');
    }
  } catch (error) {
    console.error('Error creating admin user:', error);
  }
};

module.exports = connectDB;
